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
import type { CollaborationStepKey, CollaborationWorkflowId } from "./workflow";

export interface CreateCollaborationInput {
  organizationId: string;
  workflowId: CollaborationWorkflowId;
  objective: string;
  participatingAgentIds: CollaborationAgentDefinitionId[];
  initiative: CollaborationInitiativeRef | null;
  steps: Array<{
    stepKey: CollaborationStepKey;
    stepIndex: number;
    title: string;
    agentDefinitionId: CollaborationAgentDefinitionId;
  }>;
}

export interface ClaimedCollaborationStep {
  collaboration: CollaborationRecord;
  step: CollaborationStepRecord;
}

export interface CollaborationStepPatch {
  status?: CollaborationStepStatus;
  agentRunId?: string | null;
  input?: Record<string, unknown> | null;
  responseText?: string | null;
  toolActivity?: CollaborationToolActivity[];
  errorMessage?: string | null;
  attemptCount?: number;
  startedAt?: string | null;
  completedAt?: string | null;
}

export interface CollaborationPatch {
  status?: CollaborationStatus;
  currentStepKey?: string | null;
  finalResult?: Record<string, unknown> | null;
  errorMessage?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
}

export interface UpsertArtifactInput {
  collaborationId: string;
  organizationId: string;
  stepId: string;
  artifactType: CollaborationArtifactType;
  contributingAgentId: CollaborationAgentDefinitionId;
  payload: Record<string, unknown>;
}

export interface ReplaceWorkItemsInput {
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
}

export interface CollaborationRepository {
  create(input: CreateCollaborationInput): Promise<CollaborationRecord>;
  get(id: string): Promise<CollaborationRecord | null>;
  list(): Promise<CollaborationSummary[]>;
  update(id: string, patch: CollaborationPatch): Promise<CollaborationRecord>;
  claimNextPendingStep(collaborationId: string): Promise<ClaimedCollaborationStep | null>;
  claimFailedStep(collaborationId: string): Promise<ClaimedCollaborationStep | null>;
  updateStep(
    stepId: string,
    patch: CollaborationStepPatch,
  ): Promise<CollaborationStepRecord>;
  upsertArtifact(input: UpsertArtifactInput): Promise<CollaborationArtifactRecord>;
  replaceWorkItems(
    input: ReplaceWorkItemsInput,
  ): Promise<CollaborationWorkItemRecord[]>;
}

export class MemoryCollaborationRepository implements CollaborationRepository {
  private readonly collaborations = new Map<string, CollaborationRecord>();

  async create(input: CreateCollaborationInput): Promise<CollaborationRecord> {
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const record: CollaborationRecord = {
      id,
      organizationId: input.organizationId,
      workflowId: input.workflowId,
      objective: input.objective,
      status: "pending",
      participatingAgentIds: [...input.participatingAgentIds],
      currentStepKey: input.steps[0]?.stepKey ?? null,
      finalResult: null,
      errorMessage: null,
      initiative: input.initiative,
      createdAt: now,
      startedAt: null,
      completedAt: null,
      updatedAt: now,
      steps: input.steps.map((step) => ({
        id: crypto.randomUUID(),
        collaborationId: id,
        organizationId: input.organizationId,
        stepKey: step.stepKey,
        stepIndex: step.stepIndex,
        title: step.title,
        agentDefinitionId: step.agentDefinitionId,
        agentRunId: null,
        status: "pending",
        input: null,
        responseText: null,
        toolActivity: [],
        errorMessage: null,
        attemptCount: 0,
        startedAt: null,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
      })),
      artifacts: [],
      workItems: [],
    };

    this.collaborations.set(id, structuredClone(record));
    return structuredClone(record);
  }

  async get(id: string): Promise<CollaborationRecord | null> {
    const record = this.collaborations.get(id);
    return record ? structuredClone(record) : null;
  }

  async list(): Promise<CollaborationSummary[]> {
    return [...this.collaborations.values()]
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      .map((record) => ({
        id: record.id,
        workflowId: record.workflowId,
        objective: record.objective,
        status: record.status,
        currentStepKey: record.currentStepKey,
        initiativeTitle: record.initiative?.title ?? null,
        errorMessage: record.errorMessage,
        createdAt: record.createdAt,
        completedAt: record.completedAt,
      }));
  }

  async update(
    id: string,
    patch: CollaborationPatch,
  ): Promise<CollaborationRecord> {
    const record = this.require(id);
    const next: CollaborationRecord = {
      ...record,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.collaborations.set(id, next);
    return structuredClone(next);
  }

  async claimNextPendingStep(
    collaborationId: string,
  ): Promise<ClaimedCollaborationStep | null> {
    return this.claimStep(collaborationId, "pending");
  }

  async claimFailedStep(
    collaborationId: string,
  ): Promise<ClaimedCollaborationStep | null> {
    return this.claimStep(collaborationId, "failed");
  }

  async updateStep(
    stepId: string,
    patch: CollaborationStepPatch,
  ): Promise<CollaborationStepRecord> {
    for (const record of this.collaborations.values()) {
      const index = record.steps.findIndex((step) => step.id === stepId);
      if (index === -1) {
        continue;
      }

      const nextStep: CollaborationStepRecord = {
        ...record.steps[index],
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      record.steps[index] = nextStep;
      record.updatedAt = nextStep.updatedAt;
      return structuredClone(nextStep);
    }

    throw new Error(`Unknown collaboration step: ${stepId}`);
  }

  async upsertArtifact(
    input: UpsertArtifactInput,
  ): Promise<CollaborationArtifactRecord> {
    const record = this.require(input.collaborationId);
    const now = new Date().toISOString();
    const existingIndex = record.artifacts.findIndex(
      (artifact) => artifact.artifactType === input.artifactType,
    );
    const next: CollaborationArtifactRecord = {
      id:
        existingIndex >= 0
          ? record.artifacts[existingIndex].id
          : crypto.randomUUID(),
      collaborationId: input.collaborationId,
      organizationId: input.organizationId,
      stepId: input.stepId,
      artifactType: input.artifactType,
      contributingAgentId: input.contributingAgentId,
      payload: structuredClone(input.payload),
      createdAt:
        existingIndex >= 0 ? record.artifacts[existingIndex].createdAt : now,
      updatedAt: now,
    };

    if (existingIndex >= 0) {
      record.artifacts[existingIndex] = next;
    } else {
      record.artifacts.push(next);
    }

    record.updatedAt = now;
    return structuredClone(next);
  }

  async replaceWorkItems(
    input: ReplaceWorkItemsInput,
  ): Promise<CollaborationWorkItemRecord[]> {
    const record = this.require(input.collaborationId);
    const now = new Date().toISOString();
    const kept = record.workItems.filter(
      (item) => item.stepId !== input.stepId,
    );
    const created: CollaborationWorkItemRecord[] = input.items.map((item) => ({
      id: crypto.randomUUID(),
      collaborationId: input.collaborationId,
      organizationId: input.organizationId,
      stepId: input.stepId,
      title: item.title,
      description: item.description,
      suggestedPersonName: item.suggestedPersonName,
      suggestedAgentDefinitionId: item.suggestedAgentDefinitionId,
      rationale: item.rationale,
      dependencies: [...item.dependencies],
      status: "proposed",
      createdAt: now,
    }));

    record.workItems = [...kept, ...created];
    record.updatedAt = now;
    return structuredClone(created);
  }

  private claimStep(
    collaborationId: string,
    status: "pending" | "failed",
  ): ClaimedCollaborationStep | null {
    const record = this.require(collaborationId);
    if (record.status === "completed" || record.status === "cancelled") {
      return null;
    }

    const ordered = [...record.steps].sort(
      (left, right) => left.stepIndex - right.stepIndex,
    );
    let step = ordered.find((candidate) => candidate.status === status);

    if (status === "pending") {
      step = ordered.find((candidate) => {
        if (candidate.status !== "pending") {
          return false;
        }

        return ordered
          .filter((prior) => prior.stepIndex < candidate.stepIndex)
          .every(
            (prior) => prior.status === "completed" || prior.status === "skipped",
          );
      });
    }

    if (!step) {
      return null;
    }

    const now = new Date().toISOString();
    step.status = "running";
    step.startedAt = now;
    step.errorMessage = null;
    step.attemptCount += 1;
    step.updatedAt = now;
    record.status = "running";
    record.currentStepKey = step.stepKey;
    record.startedAt = record.startedAt ?? now;
    record.errorMessage = null;
    record.updatedAt = now;

    return {
      collaboration: structuredClone(record),
      step: structuredClone(step),
    };
  }

  private require(id: string): CollaborationRecord {
    const record = this.collaborations.get(id);
    if (!record) {
      throw new Error(`Unknown collaboration: ${id}`);
    }
    return record;
  }
}
