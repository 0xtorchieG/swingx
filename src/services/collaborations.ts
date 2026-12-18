import "server-only";

import { z } from "zod";
import { ORGANIZATIONAL_AGENT_DEFINITION_IDS } from "@/agents/organizational/catalog";
import type {
  CollaborationAgentDefinitionId,
  CollaborationArtifactRecord,
  CollaborationArtifactType,
  CollaborationInitiativeRef,
  CollaborationRecord,
  CollaborationStatus,
  CollaborationStepRecord,
  CollaborationStepStatus,
  CollaborationSummary,
  CollaborationToolActivity,
  CollaborationWorkItemRecord,
} from "@/types/collaboration";
import { COLLABORATION_STATUSES, COLLABORATION_STEP_STATUSES } from "@/types/collaboration";
import type { InitiativeStatus } from "@/types/organization";
import type { Json, TableUpdate } from "@/types/database";
import { getOrganizationContext } from "./context";
import { getServiceClient } from "./db";
import {
  failQuery,
  OrganizationalInputError,
  OrganizationalNotFoundError,
} from "./errors";
import { embeddedOrNull, queryList, queryMaybe, readRow, uuidSchema } from "./rows";

const ARTIFACT_TYPES = [
  "organizational_brief",
  "event_plan",
  "responsibility_proposals",
  "communications_draft",
  "consolidated_plan",
] as const satisfies readonly CollaborationArtifactType[];

const agentIdSchema = z.enum(ORGANIZATIONAL_AGENT_DEFINITION_IDS);
const initiativeStatusSchema = z.enum([
  "draft",
  "planned",
  "active",
  "completed",
  "cancelled",
]);

const collaborationRowSchema = z.object({
  id: uuidSchema,
  organization_id: uuidSchema,
  initiative_id: uuidSchema.nullable(),
  workflow_id: z.string(),
  objective: z.string(),
  status: z.enum(COLLABORATION_STATUSES),
  participating_agent_ids: z.array(z.string()),
  current_step_key: z.string().nullable(),
  final_result: z.record(z.string(), z.unknown()).nullable(),
  error_message: z.string().nullable(),
  created_at: z.string(),
  started_at: z.string().nullable(),
  completed_at: z.string().nullable(),
  updated_at: z.string(),
});

const stepRowSchema = z.object({
  id: uuidSchema,
  collaboration_id: uuidSchema,
  organization_id: uuidSchema,
  step_key: z.string(),
  step_index: z.number(),
  title: z.string(),
  agent_definition_id: agentIdSchema,
  agent_run_id: uuidSchema.nullable(),
  status: z.enum(COLLABORATION_STEP_STATUSES),
  input: z.record(z.string(), z.unknown()).nullable(),
  response_text: z.string().nullable(),
  tool_activity: z.unknown(),
  error_message: z.string().nullable(),
  attempt_count: z.number(),
  started_at: z.string().nullable(),
  completed_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

const artifactRowSchema = z.object({
  id: uuidSchema,
  collaboration_id: uuidSchema,
  organization_id: uuidSchema,
  step_id: uuidSchema,
  artifact_type: z.enum(ARTIFACT_TYPES),
  contributing_agent_id: agentIdSchema,
  payload: z.record(z.string(), z.unknown()),
  created_at: z.string(),
  updated_at: z.string(),
});

const workItemRowSchema = z.object({
  id: uuidSchema,
  collaboration_id: uuidSchema,
  organization_id: uuidSchema,
  step_id: uuidSchema.nullable(),
  title: z.string(),
  description: z.string(),
  suggested_person_name: z.string().nullable(),
  suggested_agent_definition_id: agentIdSchema.nullable(),
  rationale: z.string(),
  dependencies: z.array(z.string()),
  status: z.literal("proposed"),
  created_at: z.string(),
});

const initiativeEmbedSchema = embeddedOrNull(
  z.object({
    id: uuidSchema,
    title: z.string(),
    status: initiativeStatusSchema,
  }),
);

const collaborationListRowSchema = collaborationRowSchema.extend({
  initiatives: initiativeEmbedSchema.optional(),
});

const toolActivitySchema = z.object({
  id: z.string(),
  name: z.string(),
  status: z.enum(["succeeded", "failed"]),
  durationMs: z.number(),
  errorMessage: z.string().nullable(),
});

function toJson(value: unknown): Json {
  return JSON.parse(JSON.stringify(value ?? null)) as Json;
}

function toAgentIds(values: string[]): CollaborationAgentDefinitionId[] {
  return values.filter(
    (value): value is CollaborationAgentDefinitionId =>
      agentIdSchema.safeParse(value).success,
  );
}

function toToolActivity(value: unknown): CollaborationToolActivity[] {
  const parsed = z.array(toolActivitySchema).safeParse(value);
  return parsed.success ? parsed.data : [];
}

function toStep(row: z.infer<typeof stepRowSchema>): CollaborationStepRecord {
  return {
    id: row.id,
    collaborationId: row.collaboration_id,
    organizationId: row.organization_id,
    stepKey: row.step_key,
    stepIndex: row.step_index,
    title: row.title,
    agentDefinitionId: row.agent_definition_id,
    agentRunId: row.agent_run_id,
    status: row.status,
    input: row.input,
    responseText: row.response_text,
    toolActivity: toToolActivity(row.tool_activity),
    errorMessage: row.error_message,
    attemptCount: row.attempt_count,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toArtifact(
  row: z.infer<typeof artifactRowSchema>,
): CollaborationArtifactRecord {
  return {
    id: row.id,
    collaborationId: row.collaboration_id,
    organizationId: row.organization_id,
    stepId: row.step_id,
    artifactType: row.artifact_type,
    contributingAgentId: row.contributing_agent_id,
    payload: row.payload,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toWorkItem(
  row: z.infer<typeof workItemRowSchema>,
): CollaborationWorkItemRecord {
  return {
    id: row.id,
    collaborationId: row.collaboration_id,
    organizationId: row.organization_id,
    stepId: row.step_id,
    title: row.title,
    description: row.description,
    suggestedPersonName: row.suggested_person_name,
    suggestedAgentDefinitionId: row.suggested_agent_definition_id,
    rationale: row.rationale,
    dependencies: row.dependencies,
    status: row.status,
    createdAt: row.created_at,
  };
}

function initiativeFromEmbed(
  value: { id: string; title: string; status: InitiativeStatus } | null | undefined,
): CollaborationInitiativeRef | null {
  if (!value) {
    return null;
  }

  return { id: value.id, title: value.title, status: value.status };
}

export async function listCollaborations(): Promise<CollaborationSummary[]> {
  const context = await getOrganizationContext();
  const rows = await queryList(
    "List collaborations",
    collaborationListRowSchema,
    getServiceClient()
      .from("collaborations")
      .select(
        "id, organization_id, initiative_id, workflow_id, objective, status, participating_agent_ids, current_step_key, final_result, error_message, created_at, started_at, completed_at, updated_at, initiatives (id, title, status)",
      )
      .eq("organization_id", context.organizationId)
      .order("created_at", { ascending: false })
      .limit(50),
  );

  return rows.map((row) => ({
    id: row.id,
    workflowId: row.workflow_id,
    objective: row.objective,
    status: row.status,
    currentStepKey: row.current_step_key,
    initiativeTitle: initiativeFromEmbed(row.initiatives)?.title ?? null,
    errorMessage: row.error_message,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  }));
}

export async function getCollaborationById(
  id: string,
): Promise<CollaborationRecord | null> {
  if (!uuidSchema.safeParse(id).success) {
    throw new OrganizationalInputError("Provide a valid collaboration id.");
  }

  const context = await getOrganizationContext();
  const client = getServiceClient();
  const row = await queryMaybe(
    "Load collaboration",
    collaborationListRowSchema,
    client
      .from("collaborations")
      .select(
        "id, organization_id, initiative_id, workflow_id, objective, status, participating_agent_ids, current_step_key, final_result, error_message, created_at, started_at, completed_at, updated_at, initiatives (id, title, status)",
      )
      .eq("organization_id", context.organizationId)
      .eq("id", id)
      .maybeSingle(),
  );

  if (!row) {
    return null;
  }

  const [steps, artifacts, workItems] = await Promise.all([
    queryList(
      "Load collaboration steps",
      stepRowSchema,
      client
        .from("collaboration_steps")
        .select(
          "id, collaboration_id, organization_id, step_key, step_index, title, agent_definition_id, agent_run_id, status, input, response_text, tool_activity, error_message, attempt_count, started_at, completed_at, created_at, updated_at",
        )
        .eq("organization_id", context.organizationId)
        .eq("collaboration_id", id)
        .order("step_index", { ascending: true }),
    ),
    queryList(
      "Load collaboration artifacts",
      artifactRowSchema,
      client
        .from("collaboration_artifacts")
        .select(
          "id, collaboration_id, organization_id, step_id, artifact_type, contributing_agent_id, payload, created_at, updated_at",
        )
        .eq("organization_id", context.organizationId)
        .eq("collaboration_id", id)
        .order("created_at", { ascending: true }),
    ),
    queryList(
      "Load collaboration work items",
      workItemRowSchema,
      client
        .from("collaboration_work_items")
        .select(
          "id, collaboration_id, organization_id, step_id, title, description, suggested_person_name, suggested_agent_definition_id, rationale, dependencies, status, created_at",
        )
        .eq("organization_id", context.organizationId)
        .eq("collaboration_id", id)
        .order("created_at", { ascending: true }),
    ),
  ]);

  return {
    id: row.id,
    organizationId: row.organization_id,
    workflowId: row.workflow_id,
    objective: row.objective,
    status: row.status,
    participatingAgentIds: toAgentIds(row.participating_agent_ids),
    currentStepKey: row.current_step_key,
    finalResult: row.final_result,
    errorMessage: row.error_message,
    initiative: initiativeFromEmbed(row.initiatives),
    createdAt: row.created_at,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    updatedAt: row.updated_at,
    steps: steps.map(toStep),
    artifacts: artifacts.map(toArtifact),
    workItems: workItems.map(toWorkItem),
  };
}

export async function requireCollaboration(
  id: string,
): Promise<CollaborationRecord> {
  const record = await getCollaborationById(id);
  if (!record) {
    throw new OrganizationalNotFoundError("That collaboration does not exist.");
  }
  return record;
}

export async function insertCollaboration(input: {
  organizationId: string;
  workflowId: string;
  objective: string;
  participatingAgentIds: CollaborationAgentDefinitionId[];
  initiativeId: string | null;
  steps: Array<{
    stepKey: string;
    stepIndex: number;
    title: string;
    agentDefinitionId: CollaborationAgentDefinitionId;
  }>;
}): Promise<CollaborationRecord> {
  const client = getServiceClient();
  const { data, error } = await client
    .from("collaborations")
    .insert({
      organization_id: input.organizationId,
      initiative_id: input.initiativeId,
      workflow_id: input.workflowId,
      objective: input.objective,
      status: "pending",
      participating_agent_ids: input.participatingAgentIds,
      current_step_key: input.steps[0]?.stepKey ?? null,
    })
    .select(
      "id, organization_id, initiative_id, workflow_id, objective, status, participating_agent_ids, current_step_key, final_result, error_message, created_at, started_at, completed_at, updated_at",
    )
    .single();

  if (error || !data) {
    failQuery(error, "Create collaboration");
  }

  const collaboration = readRow("Create collaboration", collaborationRowSchema, data);

  if (input.steps.length > 0) {
    const { error: stepError } = await client.from("collaboration_steps").insert(
      input.steps.map((step) => ({
        collaboration_id: collaboration.id,
        organization_id: input.organizationId,
        step_key: step.stepKey,
        step_index: step.stepIndex,
        title: step.title,
        agent_definition_id: step.agentDefinitionId,
        status: "pending",
        tool_activity: [],
      })),
    );

    if (stepError) {
      failQuery(stepError, "Create collaboration steps");
    }
  }

  const record = await getCollaborationById(collaboration.id);
  if (!record) {
    failQuery(null, "Reload collaboration");
  }
  return record;
}

export async function updateCollaborationRow(
  id: string,
  patch: {
    status?: CollaborationStatus;
    currentStepKey?: string | null;
    finalResult?: Record<string, unknown> | null;
    errorMessage?: string | null;
    startedAt?: string | null;
    completedAt?: string | null;
  },
): Promise<CollaborationRecord> {
  const context = await getOrganizationContext();
  const update: TableUpdate<"collaborations"> = {};

  if (patch.status !== undefined) {
    update.status = patch.status;
  }
  if (patch.currentStepKey !== undefined) {
    update.current_step_key = patch.currentStepKey;
  }
  if (patch.finalResult !== undefined) {
    update.final_result = patch.finalResult ? toJson(patch.finalResult) : null;
  }
  if (patch.errorMessage !== undefined) {
    update.error_message = patch.errorMessage;
  }
  if (patch.startedAt !== undefined) {
    update.started_at = patch.startedAt;
  }
  if (patch.completedAt !== undefined) {
    update.completed_at = patch.completedAt;
  }

  const { error } = await getServiceClient()
    .from("collaborations")
    .update(update)
    .eq("organization_id", context.organizationId)
    .eq("id", id);

  if (error) {
    failQuery(error, "Update collaboration");
  }

  return requireCollaboration(id);
}

export async function claimCollaborationStep(input: {
  collaborationId: string;
  status: "pending" | "failed";
}): Promise<{
  collaboration: CollaborationRecord;
  step: CollaborationStepRecord;
} | null> {
  const record = await requireCollaboration(input.collaborationId);

  if (record.status === "completed" || record.status === "cancelled") {
    return null;
  }

  const ordered = [...record.steps].sort(
    (left, right) => left.stepIndex - right.stepIndex,
  );
  const step =
    input.status === "failed"
      ? ordered.find((candidate) => candidate.status === "failed")
      : ordered.find((candidate) => {
          if (candidate.status !== "pending") {
            return false;
          }

          return ordered
            .filter((prior) => prior.stepIndex < candidate.stepIndex)
            .every(
              (prior) =>
                prior.status === "completed" || prior.status === "skipped",
            );
        });

  if (!step) {
    return null;
  }

  const now = new Date().toISOString();
  const context = await getOrganizationContext();
  const { data, error } = await getServiceClient()
    .from("collaboration_steps")
    .update({
      status: "running",
      started_at: now,
      error_message: null,
      attempt_count: step.attemptCount + 1,
    })
    .eq("organization_id", context.organizationId)
    .eq("id", step.id)
    .eq("status", input.status)
    .select(
      "id, collaboration_id, organization_id, step_key, step_index, title, agent_definition_id, agent_run_id, status, input, response_text, tool_activity, error_message, attempt_count, started_at, completed_at, created_at, updated_at",
    )
    .maybeSingle();

  if (error) {
    failQuery(error, "Claim collaboration step");
  }

  if (!data) {
    return null;
  }

  await getServiceClient()
    .from("collaborations")
    .update({
      status: "running",
      current_step_key: step.stepKey,
      started_at: record.startedAt ?? now,
      error_message: null,
    })
    .eq("organization_id", context.organizationId)
    .eq("id", record.id);

  const collaboration = await requireCollaboration(record.id);
  return {
    collaboration,
    step: toStep(readRow("Claim collaboration step", stepRowSchema, data)),
  };
}

export async function updateCollaborationStepRow(
  stepId: string,
  patch: {
    status?: CollaborationStepStatus;
    agentRunId?: string | null;
    input?: Record<string, unknown> | null;
    responseText?: string | null;
    toolActivity?: CollaborationToolActivity[];
    errorMessage?: string | null;
    attemptCount?: number;
    startedAt?: string | null;
    completedAt?: string | null;
  },
): Promise<CollaborationStepRecord> {
  if (!uuidSchema.safeParse(stepId).success) {
    throw new OrganizationalInputError("Provide a valid collaboration step id.");
  }

  const context = await getOrganizationContext();
  const update: TableUpdate<"collaboration_steps"> = {};

  if (patch.status !== undefined) {
    update.status = patch.status;
  }
  if (patch.agentRunId !== undefined) {
    update.agent_run_id = patch.agentRunId;
  }
  if (patch.input !== undefined) {
    update.input = patch.input ? toJson(patch.input) : null;
  }
  if (patch.responseText !== undefined) {
    update.response_text = patch.responseText;
  }
  if (patch.toolActivity !== undefined) {
    update.tool_activity = toJson(patch.toolActivity);
  }
  if (patch.errorMessage !== undefined) {
    update.error_message = patch.errorMessage;
  }
  if (patch.attemptCount !== undefined) {
    update.attempt_count = patch.attemptCount;
  }
  if (patch.startedAt !== undefined) {
    update.started_at = patch.startedAt;
  }
  if (patch.completedAt !== undefined) {
    update.completed_at = patch.completedAt;
  }

  const { data, error } = await getServiceClient()
    .from("collaboration_steps")
    .update(update)
    .eq("organization_id", context.organizationId)
    .eq("id", stepId)
    .select(
      "id, collaboration_id, organization_id, step_key, step_index, title, agent_definition_id, agent_run_id, status, input, response_text, tool_activity, error_message, attempt_count, started_at, completed_at, created_at, updated_at",
    )
    .single();

  if (error || !data) {
    failQuery(error, "Update collaboration step");
  }

  return toStep(readRow("Update collaboration step", stepRowSchema, data));
}

export async function upsertCollaborationArtifact(input: {
  collaborationId: string;
  organizationId: string;
  stepId: string;
  artifactType: CollaborationArtifactType;
  contributingAgentId: CollaborationAgentDefinitionId;
  payload: Record<string, unknown>;
}): Promise<CollaborationArtifactRecord> {
  const { data, error } = await getServiceClient()
    .from("collaboration_artifacts")
    .upsert(
      {
        collaboration_id: input.collaborationId,
        organization_id: input.organizationId,
        step_id: input.stepId,
        artifact_type: input.artifactType,
        contributing_agent_id: input.contributingAgentId,
        payload: toJson(input.payload),
      },
      { onConflict: "collaboration_id,artifact_type" },
    )
    .select(
      "id, collaboration_id, organization_id, step_id, artifact_type, contributing_agent_id, payload, created_at, updated_at",
    )
    .single();

  if (error || !data) {
    failQuery(error, "Persist collaboration artifact");
  }

  return toArtifact(readRow("Persist collaboration artifact", artifactRowSchema, data));
}

export async function replaceCollaborationWorkItems(input: {
  collaborationId: string;
  organizationId: string;
  stepId: string;
  items: Array<{
    title: string;
    description: string;
    suggestedPersonName: string | null;
    suggestedAgentDefinitionId: CollaborationAgentDefinitionId | null;
    rationale: string;
    dependencies: string[];
  }>;
}): Promise<CollaborationWorkItemRecord[]> {
  const context = await getOrganizationContext();
  const client = getServiceClient();
  const { error: deleteError } = await client
    .from("collaboration_work_items")
    .delete()
    .eq("organization_id", context.organizationId)
    .eq("collaboration_id", input.collaborationId)
    .eq("step_id", input.stepId);

  if (deleteError) {
    failQuery(deleteError, "Clear proposed work items");
  }

  if (input.items.length === 0) {
    return [];
  }

  const { data, error } = await client
    .from("collaboration_work_items")
    .insert(
      input.items.map((item) => ({
        collaboration_id: input.collaborationId,
        organization_id: input.organizationId,
        step_id: input.stepId,
        title: item.title,
        description: item.description,
        suggested_person_name: item.suggestedPersonName,
        suggested_agent_definition_id: item.suggestedAgentDefinitionId,
        rationale: item.rationale,
        dependencies: item.dependencies,
        status: "proposed" as const,
      })),
    )
    .select(
      "id, collaboration_id, organization_id, step_id, title, description, suggested_person_name, suggested_agent_definition_id, rationale, dependencies, status, created_at",
    );

  if (error) {
    failQuery(error, "Persist proposed work items");
  }

  return readRow(
    "Persist proposed work items",
    z.array(workItemRowSchema),
    data ?? [],
  ).map(toWorkItem);
}

export async function recordCollaborationActivity(input: {
  actorId: string | null;
  activityType: string;
  summary: string;
  collaborationId: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const context = await getOrganizationContext();
  const { error } = await getServiceClient().from("activities").insert({
    organization_id: context.organizationId,
    actor_type: input.actorId ? "agent" : "human",
    actor_id: input.actorId,
    activity_type: input.activityType,
    summary: input.summary,
    entity_type: "collaboration",
    entity_id: input.collaborationId,
    metadata: toJson(input.metadata ?? {}),
  });

  if (error) {
    failQuery(error, "Record collaboration activity");
  }
}
