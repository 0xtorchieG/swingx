import {
  claimCollaborationStep,
  getCollaborationById,
  insertCollaboration,
  listCollaborations,
  replaceCollaborationWorkItems,
  requireCollaboration,
  updateCollaborationRow,
  updateCollaborationStepRow,
  upsertCollaborationArtifact,
  recordCollaborationActivity,
} from "@/services/collaborations";
import type {
  CollaborationRecord,
  CollaborationSummary,
} from "@/types/collaboration";
import type {
  ClaimedCollaborationStep,
  CollaborationPatch,
  CollaborationRepository,
  CollaborationStepPatch,
  CreateCollaborationInput,
  ReplaceWorkItemsInput,
  UpsertArtifactInput,
} from "./repository";

export function createDatabaseCollaborationRepository(): CollaborationRepository {
  return {
    async create(input: CreateCollaborationInput): Promise<CollaborationRecord> {
      const record = await insertCollaboration({
        organizationId: input.organizationId,
        workflowId: input.workflowId,
        objective: input.objective,
        participatingAgentIds: input.participatingAgentIds,
        initiativeId: input.initiative?.id ?? null,
        steps: input.steps,
      });

      await recordCollaborationActivity({
        actorId: null,
        activityType: "collaboration.started",
        summary: `Started a collaboration: ${record.objective}`,
        collaborationId: record.id,
        metadata: { workflowId: record.workflowId },
      });

      return record;
    },

    get: getCollaborationById,
    list: listCollaborations,

    async update(
      id: string,
      patch: CollaborationPatch,
    ): Promise<CollaborationRecord> {
      const before = await requireCollaboration(id);
      const record = await updateCollaborationRow(id, patch);

      if (before.status !== record.status && record.status === "completed") {
        await recordCollaborationActivity({
          actorId: null,
          activityType: "collaboration.completed",
          summary: `Completed collaboration: ${record.objective}`,
          collaborationId: record.id,
        });
      }

      if (before.status !== record.status && record.status === "failed") {
        await recordCollaborationActivity({
          actorId: null,
          activityType: "collaboration.failed",
          summary: `Collaboration paused after a failed step: ${record.errorMessage ?? record.objective}`,
          collaborationId: record.id,
        });
      }

      return record;
    },

    async claimNextPendingStep(
      collaborationId: string,
    ): Promise<ClaimedCollaborationStep | null> {
      return claimCollaborationStep({
        collaborationId,
        status: "pending",
      });
    },

    async claimFailedStep(
      collaborationId: string,
    ): Promise<ClaimedCollaborationStep | null> {
      return claimCollaborationStep({
        collaborationId,
        status: "failed",
      });
    },

    updateStep(stepId: string, patch: CollaborationStepPatch) {
      return updateCollaborationStepRow(stepId, patch);
    },

    upsertArtifact(input: UpsertArtifactInput) {
      return upsertCollaborationArtifact(input);
    },

    replaceWorkItems(input: ReplaceWorkItemsInput) {
      return replaceCollaborationWorkItems(input);
    },
  };
}

export async function listCollaborationSummaries(): Promise<CollaborationSummary[]> {
  return listCollaborations();
}
