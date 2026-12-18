import { AgentRuntimeError } from "../errors";
import type { AgentExecutionStatus, TokenUsage, ToolCallRecord } from "../types";
import type { ExecutionRecord } from "./types";

/**
 * Ticket 01 `agent_runs` status enum. Runtime statuses map onto this set.
 * `awaiting_approval` is unused until a later approval ticket.
 */
export type AgentRunTableStatus =
  | "queued"
  | "running"
  | "succeeded"
  | "failed"
  | "awaiting_approval"
  | "cancelled";

export interface AgentRunInsertShape {
  id: string;
  organization_id: string;
  agent_id: string;
  tool_name: string | null;
  attempt: Record<string, unknown>;
  outcome: Record<string, unknown> | null;
  status: AgentRunTableStatus;
  error_message: string | null;
  approval_required: boolean;
  approval_id: null;
  started_at: string;
  completed_at: string | null;
}

export function mapRuntimeStatusToAgentRunStatus(
  status: AgentExecutionStatus,
): AgentRunTableStatus {
  switch (status) {
    case "pending":
      return "queued";
    case "running":
      return "running";
    case "completed":
      return "succeeded";
    case "failed":
      return "failed";
    case "cancelled":
      return "cancelled";
  }
}

function primaryToolName(toolCalls: ToolCallRecord[] | undefined): string | null {
  return toolCalls && toolCalls.length > 0 ? toolCalls[0].name : null;
}

function usageJson(usage: TokenUsage | null | undefined): Record<string, number> | null {
  if (!usage) {
    return null;
  }

  return {
    prompt_tokens: usage.promptTokens,
    completion_tokens: usage.completionTokens,
    total_tokens: usage.totalTokens,
  };
}

/**
 * Maps a runtime execution record onto the Ticket 01 `agent_runs` row shape.
 *
 * Gaps that this ticket does not change:
 * - `organization_id` is required and has no runtime-only fallback.
 * - `agent_id` is a UUID foreign key to `agents`, not the definition string id.
 * - Provider, model, iterations, token usage, and per-tool details have no
 *   dedicated columns; they are stored in `attempt` / `outcome` JSON.
 * - Writes are service-role only. A later service should implement
 *   `ExecutionPersistence` and insert through business logic, not from the
 *   runtime directly.
 */
export function mapExecutionToAgentRunInsert(
  record: ExecutionRecord,
): AgentRunInsertShape {
  if (!record.organizationId) {
    throw new AgentRuntimeError(
      "persistence_failure",
      "Cannot persist an agent run without organizationId.",
    );
  }

  if (!record.databaseAgentId) {
    throw new AgentRuntimeError(
      "persistence_failure",
      "Cannot persist an agent run without databaseAgentId.",
    );
  }

  const result = record.result;

  return {
    id: record.id,
    organization_id: record.organizationId,
    agent_id: record.databaseAgentId,
    tool_name: primaryToolName(result?.toolCalls),
    attempt: {
      agent_definition_id: record.agentId,
      input: record.input,
      provider: result?.provider ?? null,
      model: result?.model ?? null,
      iterations: result?.iterations ?? null,
      tool_calls: result?.toolCalls ?? [],
      runtime: "mastra",
    },
    outcome: result
      ? {
          response: result.response,
          output: result.output,
          usage: usageJson(result.usage),
          status: result.status,
        }
      : null,
    status: mapRuntimeStatusToAgentRunStatus(record.status),
    error_message: record.error?.message ?? result?.error?.message ?? null,
    approval_required: false,
    approval_id: null,
    started_at: record.startedAt,
    completed_at: record.completedAt,
  };
}
