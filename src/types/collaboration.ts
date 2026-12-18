import type { InitiativeStatus } from "./organization";

export type CollaborationAgentDefinitionId =
  | "organization-coordinator"
  | "event-planner"
  | "communications-agent";

export type CollaborationStatus =
  | "pending"
  | "running"
  | "failed"
  | "completed"
  | "cancelled";

export type CollaborationStepStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "skipped";

export type CollaborationWorkItemStatus = "proposed";

export type CollaborationArtifactType =
  | "organizational_brief"
  | "event_plan"
  | "responsibility_proposals"
  | "communications_draft"
  | "consolidated_plan";

export const COLLABORATION_STATUSES = [
  "pending",
  "running",
  "failed",
  "completed",
  "cancelled",
] as const satisfies readonly CollaborationStatus[];

export const COLLABORATION_STEP_STATUSES = [
  "pending",
  "running",
  "completed",
  "failed",
  "skipped",
] as const satisfies readonly CollaborationStepStatus[];

export interface CollaborationInitiativeRef {
  id: string;
  title: string;
  status: InitiativeStatus;
}

export interface CollaborationParticipant {
  definitionId: CollaborationAgentDefinitionId;
  name: string;
  agentId: string | null;
}

export interface CollaborationToolActivity {
  id: string;
  name: string;
  status: "succeeded" | "failed";
  durationMs: number;
  errorMessage: string | null;
}

export interface CollaborationStepRecord {
  id: string;
  collaborationId: string;
  organizationId: string;
  stepKey: string;
  stepIndex: number;
  title: string;
  agentDefinitionId: CollaborationAgentDefinitionId;
  agentRunId: string | null;
  status: CollaborationStepStatus;
  input: Record<string, unknown> | null;
  responseText: string | null;
  toolActivity: CollaborationToolActivity[];
  errorMessage: string | null;
  attemptCount: number;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CollaborationArtifactRecord {
  id: string;
  collaborationId: string;
  organizationId: string;
  stepId: string;
  artifactType: CollaborationArtifactType;
  contributingAgentId: CollaborationAgentDefinitionId;
  payload: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface CollaborationWorkItemRecord {
  id: string;
  collaborationId: string;
  organizationId: string;
  stepId: string | null;
  title: string;
  description: string;
  suggestedPersonName: string | null;
  suggestedAgentDefinitionId: CollaborationAgentDefinitionId | null;
  rationale: string;
  dependencies: string[];
  status: CollaborationWorkItemStatus;
  createdAt: string;
}

export interface CollaborationRecord {
  id: string;
  organizationId: string;
  workflowId: string;
  objective: string;
  status: CollaborationStatus;
  participatingAgentIds: CollaborationAgentDefinitionId[];
  currentStepKey: string | null;
  finalResult: Record<string, unknown> | null;
  errorMessage: string | null;
  initiative: CollaborationInitiativeRef | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  updatedAt: string;
  steps: CollaborationStepRecord[];
  artifacts: CollaborationArtifactRecord[];
  workItems: CollaborationWorkItemRecord[];
}

export interface CollaborationSummary {
  id: string;
  workflowId: string;
  objective: string;
  status: CollaborationStatus;
  currentStepKey: string | null;
  initiativeTitle: string | null;
  errorMessage: string | null;
  createdAt: string;
  completedAt: string | null;
}
