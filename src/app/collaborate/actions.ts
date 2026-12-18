"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  CollaborationOrchestratorError,
  createOrganizationalCollaborationOrchestrator,
  DEFAULT_ROWING_DAY_OBJECTIVE,
  INTRODUCTORY_ROWING_DAY_WORKFLOW_ID,
  toCollaborationWorkspaceView,
  type CollaborationWorkspaceView,
} from "@/agents/collaboration";
import { AgentRuntimeError, toPublicError } from "@/agents/errors";
import { getOrganizationContext } from "@/services/context";
import { OrganizationalInputError, OrganizationalNotFoundError } from "@/services/errors";
import { listInitiatives } from "@/services/work";

const MAX_OBJECTIVE_LENGTH = 4_000;

interface CollaborationActionState {
  error: string | null;
  collaborationId: string | null;
}

function failure(message: string): CollaborationActionState {
  return { error: message, collaborationId: null };
}

function publicMessage(error: unknown): string {
  if (
    error instanceof OrganizationalInputError ||
    error instanceof OrganizationalNotFoundError
  ) {
    return error.message;
  }

  if (error instanceof CollaborationOrchestratorError) {
    return error.message;
  }

  if (error instanceof AgentRuntimeError) {
    return error.message;
  }

  return toPublicError(error).message;
}

async function resolveIntroductoryInitiative() {
  const initiatives = await listInitiatives();
  return (
    initiatives.find((initiative) =>
      /introductory rowing/i.test(initiative.title),
    ) ?? null
  );
}

export async function startIntroductoryRowingCollaboration(
  _previous: CollaborationActionState | null,
  formData: FormData,
): Promise<CollaborationActionState> {
  const raw = formData.get("objective");
  const objective =
    typeof raw === "string" && raw.trim()
      ? raw.trim()
      : DEFAULT_ROWING_DAY_OBJECTIVE;

  if (objective.length > MAX_OBJECTIVE_LENGTH) {
    return failure(`Keep the objective under ${MAX_OBJECTIVE_LENGTH} characters.`);
  }

  let collaborationId: string;

  try {
    await getOrganizationContext();
    const initiative = await resolveIntroductoryInitiative();
    const orchestrator = await createOrganizationalCollaborationOrchestrator();
    const record = await orchestrator.start({
      workflowId: INTRODUCTORY_ROWING_DAY_WORKFLOW_ID,
      objective,
      initiative: initiative
        ? {
            id: initiative.id,
            title: initiative.title,
            status: initiative.status,
          }
        : null,
    });
    collaborationId = record.id;
  } catch (error) {
    return failure(publicMessage(error));
  }

  revalidatePath("/collaborate");
  redirect(`/collaborate/${collaborationId}`);
}

export async function advanceCollaborationAction(
  collaborationId: string,
): Promise<{ error: string | null; view: CollaborationWorkspaceView | null }> {
  try {
    const orchestrator = await createOrganizationalCollaborationOrchestrator();
    const record = await orchestrator.advance(collaborationId);
    revalidatePath(`/collaborate/${collaborationId}`);
    revalidatePath("/collaborate");
    revalidatePath("/");
    revalidatePath("/activity");
    return { error: null, view: toCollaborationWorkspaceView(record) };
  } catch (error) {
    return { error: publicMessage(error), view: null };
  }
}

export async function retryCollaborationStepAction(
  collaborationId: string,
): Promise<{ error: string | null; view: CollaborationWorkspaceView | null }> {
  try {
    const orchestrator = await createOrganizationalCollaborationOrchestrator();
    const record = await orchestrator.retryFailedStep(collaborationId);
    revalidatePath(`/collaborate/${collaborationId}`);
    revalidatePath("/collaborate");
    revalidatePath("/");
    revalidatePath("/activity");
    return { error: null, view: toCollaborationWorkspaceView(record) };
  } catch (error) {
    return { error: publicMessage(error), view: null };
  }
}

