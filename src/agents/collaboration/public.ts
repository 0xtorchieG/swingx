import { catalogEntryFor } from "../organizational/catalog";
import type {
  CollaborationArtifactType,
  CollaborationRecord,
  CollaborationStatus,
  CollaborationStepRecord,
  CollaborationSummary,
} from "@/types/collaboration";
import { requireWorkflow } from "./workflow";
import {
  asCommunicationsDraft,
  asConsolidatedPlan,
  asEventPlan,
  asOrganizationalBrief,
} from "./workflow";

export interface CollaborationWorkspaceView {
  id: string;
  workflowId: string;
  workflowTitle: string;
  workflowDescription: string;
  objective: string;
  status: CollaborationStatus;
  currentStepKey: string | null;
  errorMessage: string | null;
  initiativeTitle: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  participants: Array<{
    definitionId: string;
    name: string;
  }>;
  steps: CollaborationStepView[];
  artifacts: CollaborationArtifactView[];
  workItems: CollaborationWorkItemView[];
  finalResult: Record<string, unknown> | null;
  canAdvance: boolean;
  canRetry: boolean;
}

export interface CollaborationStepView {
  id: string;
  stepKey: string;
  stepIndex: number;
  title: string;
  agentDefinitionId: string;
  agentName: string;
  status: CollaborationStepRecord["status"];
  agentRunId: string | null;
  responseText: string | null;
  toolActivity: CollaborationStepRecord["toolActivity"];
  errorMessage: string | null;
  attemptCount: number;
  startedAt: string | null;
  completedAt: string | null;
  durationMs: number | null;
}

export interface CollaborationArtifactView {
  id: string;
  artifactType: CollaborationArtifactType;
  label: string;
  contributingAgentId: string;
  contributingAgentName: string;
  stepId: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface CollaborationWorkItemView {
  id: string;
  title: string;
  description: string;
  suggestedPersonName: string | null;
  suggestedAgentName: string | null;
  rationale: string;
  dependencies: string[];
  status: "proposed";
}

const ARTIFACT_LABELS: Record<CollaborationArtifactType, string> = {
  organizational_brief: "Organizational brief",
  event_plan: "Event plan",
  responsibility_proposals: "Responsibility proposals",
  communications_draft: "Communications draft",
  consolidated_plan: "Consolidated plan",
};

export function toCollaborationWorkspaceView(
  record: CollaborationRecord,
): CollaborationWorkspaceView {
  const workflow = requireWorkflow(record.workflowId);
  const failed = record.steps.some((step) => step.status === "failed");
  const pending = record.steps.some((step) => step.status === "pending");
  const running = record.steps.some((step) => step.status === "running");

  return {
    id: record.id,
    workflowId: record.workflowId,
    workflowTitle: workflow.title,
    workflowDescription: workflow.description,
    objective: record.objective,
    status: record.status,
    currentStepKey: record.currentStepKey,
    errorMessage: record.errorMessage,
    initiativeTitle: record.initiative?.title ?? null,
    createdAt: record.createdAt,
    startedAt: record.startedAt,
    completedAt: record.completedAt,
    participants: workflow.participatingAgentIds.map((definitionId) => ({
      definitionId,
      name: catalogEntryFor(definitionId)?.name ?? definitionId,
    })),
    steps: record.steps
      .slice()
      .sort((left, right) => left.stepIndex - right.stepIndex)
      .map(toStepView),
    artifacts: record.artifacts.map((artifact) => ({
      id: artifact.id,
      artifactType: artifact.artifactType,
      label: ARTIFACT_LABELS[artifact.artifactType],
      contributingAgentId: artifact.contributingAgentId,
      contributingAgentName:
        catalogEntryFor(artifact.contributingAgentId)?.name ??
        artifact.contributingAgentId,
      stepId: artifact.stepId,
      payload: artifact.payload,
      createdAt: artifact.createdAt,
    })),
    workItems: record.workItems.map((item) => ({
      id: item.id,
      title: item.title,
      description: item.description,
      suggestedPersonName: item.suggestedPersonName,
      suggestedAgentName: item.suggestedAgentDefinitionId
        ? (catalogEntryFor(item.suggestedAgentDefinitionId)?.name ??
          item.suggestedAgentDefinitionId)
        : null,
      rationale: item.rationale,
      dependencies: item.dependencies,
      status: "proposed",
    })),
    finalResult: record.finalResult,
    canAdvance:
      !running &&
      !failed &&
      pending &&
      (record.status === "pending" || record.status === "running"),
    canRetry: record.status === "failed" && failed,
  };
}

function toStepView(step: CollaborationStepRecord): CollaborationStepView {
  const durationMs =
    step.startedAt && step.completedAt
      ? Math.max(
          0,
          new Date(step.completedAt).getTime() - new Date(step.startedAt).getTime(),
        )
      : null;

  return {
    id: step.id,
    stepKey: step.stepKey,
    stepIndex: step.stepIndex,
    title: step.title,
    agentDefinitionId: step.agentDefinitionId,
    agentName: catalogEntryFor(step.agentDefinitionId)?.name ?? step.agentDefinitionId,
    status: step.status,
    agentRunId: step.agentRunId,
    responseText: step.responseText,
    toolActivity: step.toolActivity,
    errorMessage: step.errorMessage,
    attemptCount: step.attemptCount,
    startedAt: step.startedAt,
    completedAt: step.completedAt,
    durationMs,
  };
}

export function toCollaborationSummaryView(summary: CollaborationSummary) {
  const workflow = requireWorkflow(summary.workflowId);
  return {
    ...summary,
    workflowTitle: workflow.title,
  };
}

export {
  asCommunicationsDraft,
  asConsolidatedPlan,
  asEventPlan,
  asOrganizationalBrief,
};
