import "server-only";

import { z } from "zod";
import {
  mapExecutionToAgentRunInsert,
  mapRuntimeStatusToAgentRunStatus,
} from "@/agents/persistence/agent-runs";
import { assertLifecycleTransition } from "@/agents/persistence/lifecycle";
import type { ExecutionRecord } from "@/agents/persistence/types";
import type { PublicAgentError } from "@/agents/errors";
import type { AgentExecutionResult, AgentExecutionStatus } from "@/agents/types";
import type { Json } from "@/types/database";
import type { AgentRunSummary } from "@/types/organizational-context";
import type { AgentRunStatus } from "@/types/organization";
import { getOrganizationContext } from "./context";
import { getServiceClient } from "./db";
import {
  failQuery,
  OrganizationalDataError,
  OrganizationalInputError,
} from "./errors";
import { queryList, readRow, uuidSchema } from "./rows";

const AGENT_RUN_STATUSES = [
  "queued",
  "running",
  "succeeded",
  "failed",
  "awaiting_approval",
  "cancelled",
] as const satisfies readonly AgentRunStatus[];

const agentRunRowSchema = z.object({
  id: uuidSchema,
  organization_id: uuidSchema,
  agent_id: uuidSchema,
  tool_name: z.string().nullable(),
  attempt: z.record(z.string(), z.unknown()),
  outcome: z.record(z.string(), z.unknown()).nullable(),
  status: z.enum(AGENT_RUN_STATUSES),
  error_message: z.string().nullable(),
  approval_required: z.boolean(),
  approval_id: uuidSchema.nullable(),
  started_at: z.string(),
  completed_at: z.string().nullable(),
});

function toJson(value: unknown): Json {
  return JSON.parse(JSON.stringify(value ?? null)) as Json;
}

function previewText(value: unknown, max = 240): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) {
      return null;
    }
    return trimmed.length > max ? `${trimmed.slice(0, max)}…` : trimmed;
  }

  if (value && typeof value === "object") {
    try {
      const serialized = JSON.stringify(value);
      return serialized.length > max ? `${serialized.slice(0, max)}…` : serialized;
    } catch {
      return null;
    }
  }

  return null;
}

function statusFromRun(status: AgentRunStatus): AgentExecutionStatus {
  switch (status) {
    case "queued":
      return "pending";
    case "running":
      return "running";
    case "succeeded":
      return "completed";
    case "failed":
      return "failed";
    case "cancelled":
      return "cancelled";
    case "awaiting_approval":
      return "running";
  }
}

export async function upsertAgentRunFromExecution(
  record: ExecutionRecord,
): Promise<void> {
  const row = mapExecutionToAgentRunInsert(record);
  const client = getServiceClient();
  const { error } = await client.from("agent_runs").upsert(
    {
      id: row.id,
      organization_id: row.organization_id,
      agent_id: row.agent_id,
      tool_name: row.tool_name,
      attempt: toJson(row.attempt),
      outcome: row.outcome ? toJson(row.outcome) : null,
      status: row.status,
      error_message: row.error_message,
      approval_required: row.approval_required,
      approval_id: row.approval_id,
      started_at: row.started_at,
      completed_at: row.completed_at,
    },
    { onConflict: "id" },
  );

  if (error) {
    failQuery(error, "Persist agent run");
  }
}

export async function getExecutionRecordById(
  id: string,
): Promise<ExecutionRecord | null> {
  if (!uuidSchema.safeParse(id).success) {
    throw new OrganizationalInputError("Provide a valid execution id.");
  }

  const context = await getOrganizationContext();
  const client = getServiceClient();
  const { data, error } = await client
    .from("agent_runs")
    .select(
      "id, organization_id, agent_id, tool_name, attempt, outcome, status, error_message, approval_required, approval_id, started_at, completed_at",
    )
    .eq("organization_id", context.organizationId)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    failQuery(error, "Load agent run");
  }

  if (!data) {
    return null;
  }

  const row = readRow("Load agent run", agentRunRowSchema, data);
  const attempt = row.attempt;
  const outcome = row.outcome;
  const result = outcome
    ? ({
        executionId: row.id,
        agentId:
          typeof attempt.agent_definition_id === "string"
            ? attempt.agent_definition_id
            : row.agent_id,
        status: statusFromRun(row.status),
        startedAt: row.started_at,
        completedAt: row.completed_at,
        response: typeof outcome.response === "string" ? outcome.response : null,
        output: outcome.output ?? null,
        toolCalls: Array.isArray(attempt.tool_calls) ? attempt.tool_calls : [],
        error: row.error_message
          ? ({
              code: "provider_api_error",
              message: row.error_message,
            } satisfies PublicAgentError)
          : null,
        provider: typeof attempt.provider === "string" ? attempt.provider : "unknown",
        model: typeof attempt.model === "string" ? attempt.model : "unknown",
        usage: null,
        iterations: typeof attempt.iterations === "number" ? attempt.iterations : 0,
      } satisfies AgentExecutionResult)
    : null;

  return {
    id: row.id,
    agentId:
      typeof attempt.agent_definition_id === "string"
        ? attempt.agent_definition_id
        : row.agent_id,
    status: statusFromRun(row.status),
    startedAt: row.started_at,
    completedAt: row.completed_at,
    input: attempt.input ?? null,
    organizationId: row.organization_id,
    databaseAgentId: row.agent_id,
    result,
    error: result?.error ?? null,
  };
}

export async function listRecentAgentRuns(
  agentId: string,
  limit = 5,
): Promise<AgentRunSummary[]> {
  if (!uuidSchema.safeParse(agentId).success) {
    throw new OrganizationalInputError("Provide a valid agent id.");
  }

  const pageLimit = Math.min(Math.max(limit, 1), 25);
  const context = await getOrganizationContext();
  const client = getServiceClient();
  const rows = await queryList(
    "Load recent agent runs",
    agentRunRowSchema,
    client
      .from("agent_runs")
      .select(
        "id, organization_id, agent_id, tool_name, attempt, outcome, status, error_message, approval_required, approval_id, started_at, completed_at",
      )
      .eq("organization_id", context.organizationId)
      .eq("agent_id", agentId)
      .order("started_at", { ascending: false })
      .limit(pageLimit),
  );

  return rows.map((row) => ({
    id: row.id,
    agentId: row.agent_id,
    status: row.status,
    toolName: row.tool_name,
    errorMessage: row.error_message,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    inputPreview: previewText(row.attempt.input),
    responsePreview: previewText(row.outcome?.response),
  }));
}

export function assertAgentRunLifecycle(
  from: ExecutionRecord["status"],
  to: ExecutionRecord["status"],
): void {
  assertLifecycleTransition(from, to);
}

export function publicAgentRunStatus(
  status: ExecutionRecord["status"],
): ReturnType<typeof mapRuntimeStatusToAgentRunStatus> {
  return mapRuntimeStatusToAgentRunStatus(status);
}

export function requirePersistedIdentifiers(record: ExecutionRecord): void {
  if (!record.organizationId || !record.databaseAgentId) {
    throw new OrganizationalDataError(
      "Agent execution is missing organization or agent identity.",
    );
  }
}
