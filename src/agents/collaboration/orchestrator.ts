import { toInvocationView } from "../organizational/public";
import type { OrganizationalAgentDefinitionId } from "../organizational/catalog";
import { catalogEntryFor } from "../organizational/catalog";
import type { AgentRuntime } from "../runtime";
import type { AgentExecutionResult } from "../types";
import type {
  CollaborationAgentDefinitionId,
  CollaborationInitiativeRef,
  CollaborationRecord,
  CollaborationToolActivity,
} from "@/types/collaboration";
import { INTRODUCTORY_ROWING_DAY_WORKFLOW_ID } from "./workflow";
import { extractJsonObject } from "./parse";
import type { CollaborationRepository } from "./repository";
import {
  extraArtifactsFromPrimary,
  parsePrimaryArtifact,
  requireWorkflow,
  workItemsFromArtifact,
  type CollaborationStepDefinition,
  type CollaborationWorkflowDefinition,
  type CollaborationWorkflowId,
} from "./workflow";
import { buildStepPrompt } from "./workflow";
import type { CollaborationArtifactPayload } from "./schemas";
import { createSwingxRequestContext } from "@/mastra/context";
import type { CollaborationWorkflowInput } from "@/mastra/workflows/introductory-rowing-day";
import {
  assessmentBlocksExecution,
  evaluatePurposeAlignment,
  formatPurposeResponse,
  loadPurposeContext,
} from "../purpose";
import { CONFIGURED_MISSION_FALLBACK } from "../purpose/config";

const MAX_ORCHESTRATOR_LOOPS = 8;
const MAX_STEP_ATTEMPTS = 3;

export interface CollaborationAgentDirectory {
  organizationId: string;
  agents: Record<OrganizationalAgentDefinitionId, string>;
}

export interface StartCollaborationInput {
  workflowId: CollaborationWorkflowId;
  objective: string;
  initiative?: CollaborationInitiativeRef | null;
}

export class CollaborationOrchestratorError extends Error {
  readonly code:
    | "unknown_collaboration"
    | "invalid_workflow"
    | "no_step_to_run"
    | "step_in_progress"
    | "max_attempts"
    | "delegation_loop";

  constructor(
    code: CollaborationOrchestratorError["code"],
    message: string,
  ) {
    super(message);
    this.name = "CollaborationOrchestratorError";
    this.code = code;
  }
}

export interface CollaborationOrchestrator {
  start(input: StartCollaborationInput): Promise<CollaborationRecord>;
  advance(collaborationId: string): Promise<CollaborationRecord>;
  retryFailedStep(collaborationId: string): Promise<CollaborationRecord>;
  runUntilBlocked(collaborationId: string): Promise<CollaborationRecord>;
  get(collaborationId: string): Promise<CollaborationRecord>;
  list(): Promise<Awaited<ReturnType<CollaborationRepository["list"]>>>;
}

export function createCollaborationOrchestrator(params: {
  runtime: AgentRuntime;
  repository: CollaborationRepository;
  directory: CollaborationAgentDirectory;
}): CollaborationOrchestrator {
  const { runtime, repository, directory } = params;

  return {
    start: (input) => startCollaboration(input, repository, directory),
    advance: (id) =>
      advanceCollaboration(id, { runtime, repository, directory }, "pending"),
    retryFailedStep: (id) =>
      advanceCollaboration(id, { runtime, repository, directory }, "failed"),
    runUntilBlocked: (id) =>
      runUntilBlocked(id, { runtime, repository, directory }),
    get: async (id) => {
      const record = await repository.get(id);
      if (!record) {
        throw new CollaborationOrchestratorError(
          "unknown_collaboration",
          "That collaboration does not exist.",
        );
      }
      return record;
    },
    list: () => repository.list(),
  };
}

async function startCollaboration(
  input: StartCollaborationInput,
  repository: CollaborationRepository,
  directory: CollaborationAgentDirectory,
): Promise<CollaborationRecord> {
  let workflow: CollaborationWorkflowDefinition;
  try {
    workflow = requireWorkflow(input.workflowId);
  } catch {
    throw new CollaborationOrchestratorError(
      "invalid_workflow",
      "Unknown collaboration workflow.",
    );
  }

  const objective = input.objective.trim();
  if (!objective) {
    throw new CollaborationOrchestratorError(
      "invalid_workflow",
      "Provide an organizational objective.",
    );
  }

  return repository.create({
    organizationId: directory.organizationId,
    workflowId: workflow.id,
    objective,
    participatingAgentIds: workflow.participatingAgentIds,
    initiative: input.initiative ?? null,
    steps: workflow.steps.map((step, index) => ({
      stepKey: step.key,
      stepIndex: index,
      title: step.title,
      agentDefinitionId: step.agentId,
    })),
  });
}

async function runUntilBlocked(
  collaborationId: string,
  deps: {
    runtime: AgentRuntime;
    repository: CollaborationRepository;
    directory: CollaborationAgentDirectory;
  },
): Promise<CollaborationRecord> {
  let loops = 0;
  let record = await requireCollaboration(deps.repository, collaborationId);

  while (record.status === "pending" || record.status === "running") {
    loops += 1;
    if (loops > MAX_ORCHESTRATOR_LOOPS) {
      throw new CollaborationOrchestratorError(
        "delegation_loop",
        "Collaboration exceeded the maximum number of orchestrator steps.",
      );
    }

    const before = record.steps.map((step) => `${step.id}:${step.status}`).join("|");
    record = await advanceCollaboration(collaborationId, deps, "pending");
    const after = record.steps.map((step) => `${step.id}:${step.status}`).join("|");

    if (before === after) {
      break;
    }
  }

  return record;
}

async function advanceCollaboration(
  collaborationId: string,
  deps: {
    runtime: AgentRuntime;
    repository: CollaborationRepository;
    directory: CollaborationAgentDirectory;
  },
  claim: "pending" | "failed",
): Promise<CollaborationRecord> {
  const claimed =
    claim === "failed"
      ? await deps.repository.claimFailedStep(collaborationId)
      : await deps.repository.claimNextPendingStep(collaborationId);

  if (!claimed) {
    const current = await requireCollaboration(deps.repository, collaborationId);
    return finalizeIfIdle(current, deps.repository);
  }

  if (claimed.step.attemptCount > MAX_STEP_ATTEMPTS) {
    await deps.repository.updateStep(claimed.step.id, {
      status: "failed",
      errorMessage: "This step exceeded the retry limit.",
      completedAt: new Date().toISOString(),
    });
    return deps.repository.update(collaborationId, {
      status: "failed",
      errorMessage: `${claimed.step.title} exceeded the retry limit.`,
      currentStepKey: claimed.step.stepKey,
    });
  }

  const workflow = requireWorkflow(claimed.collaboration.workflowId);
  const stepDef = workflow.steps.find((step) => step.key === claimed.step.stepKey);

  if (!stepDef) {
    throw new CollaborationOrchestratorError(
      "invalid_workflow",
      `Unknown step ${claimed.step.stepKey}.`,
    );
  }

  return executeClaimedStep(claimed.collaboration, claimed.step.id, stepDef, deps);
}

async function executeClaimedStep(
  collaboration: CollaborationRecord,
  stepId: string,
  stepDef: CollaborationStepDefinition,
  deps: {
    runtime: AgentRuntime;
    repository: CollaborationRepository;
    directory: CollaborationAgentDirectory;
  },
): Promise<CollaborationRecord> {
  const workflow = requireWorkflow(collaboration.workflowId);
  const priorArtifacts = collaboration.artifacts
    .slice()
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
    .map((artifact) => ({
      artifactType: artifact.artifactType,
      contributingAgentId: artifact.contributingAgentId,
      payload: artifact.payload,
    }));

  const prompt = buildStepPrompt({
    workflow,
    step: stepDef,
    objective: collaboration.objective,
    initiativeTitle: collaboration.initiative?.title ?? null,
    priorArtifacts,
  });

  const databaseAgentId = deps.directory.agents[stepDef.agentId];
  await deps.repository.updateStep(stepId, {
    input: {
      objective: collaboration.objective,
      stepKey: stepDef.key,
      priorArtifactTypes: priorArtifacts.map((artifact) => artifact.artifactType),
      runtime: "mastra",
    },
  });

  if (deps.runtime.evaluatePurpose) {
    let purposeContext;
    try {
      purposeContext = await (deps.runtime.loadPurposeContext ?? loadPurposeContext)();
    } catch {
      purposeContext = {
        organizationName: "the organization",
        mission: CONFIGURED_MISSION_FALLBACK,
        missionSource: "configuration" as const,
        goals: [],
        initiatives: [],
      };
    }

    const catalog = catalogEntryFor(stepDef.agentId);
    const assessment = await evaluatePurposeAlignment(
      {
        request: `${stepDef.title}: ${collaboration.objective}`,
        agent: {
          id: stepDef.agentId,
          name: catalog?.name ?? stepDef.agentId,
          purpose: catalog?.purpose ?? "",
          responsibilities: catalog?.capabilities ? [...catalog.capabilities] : [],
        },
        context: purposeContext,
      },
      deps.runtime.evaluatePurpose,
    );

    if (assessmentBlocksExecution(assessment)) {
      const message = formatPurposeResponse(assessment, purposeContext);
      const completedAt = new Date().toISOString();
      await deps.repository.updateStep(stepId, {
        status: "failed",
        responseText: message,
        toolActivity: [],
        errorMessage: message,
        completedAt,
        input: {
          objective: collaboration.objective,
          stepKey: stepDef.key,
          priorArtifactTypes: priorArtifacts.map((artifact) => artifact.artifactType),
          runtime: "mastra",
          purposeAlignment: assessment,
        },
      });
      return deps.repository.update(collaboration.id, {
        status: "failed",
        currentStepKey: stepDef.key,
        errorMessage: message,
      });
    }
  }

  const result = await executeCollaborationWorkflowStep({
    runtime: deps.runtime,
    agentId: stepDef.agentId,
    stepKey: stepDef.key,
    prompt,
    purposeSubject: collaboration.objective,
    organizationId: deps.directory.organizationId,
    databaseAgentId,
    collaborationId: collaboration.id,
    workflowId: workflow.id,
  });

  const toolActivity: CollaborationToolActivity[] = toInvocationView(
    result,
  ).toolCalls.map((call) => ({
    id: call.id,
    name: call.name,
    status: call.status,
    durationMs: call.durationMs,
    errorMessage: call.error?.message ?? null,
  }));

  const completedAt = result.completedAt ?? new Date().toISOString();

  if (
    result.purposeAlignment &&
    (result.purposeAlignment.outcome === "out_of_scope" ||
      result.purposeAlignment.outcome === "unclear")
  ) {
    const message = result.response ?? result.purposeAlignment.explanation;
    await deps.repository.updateStep(stepId, {
      status: "failed",
      agentRunId: result.executionId || null,
      responseText: message,
      toolActivity,
      errorMessage: message,
      completedAt,
    });
    return deps.repository.update(collaboration.id, {
      status: "failed",
      currentStepKey: stepDef.key,
      errorMessage: message,
    });
  }

  if (result.status !== "completed" || !result.response) {
    const message =
      result.error?.message ??
      `${catalogEntryFor(stepDef.agentId)?.name ?? stepDef.agentId} did not finish.`;

    await deps.repository.updateStep(stepId, {
      status: "failed",
      agentRunId: result.executionId || null,
      responseText: result.response,
      toolActivity,
      errorMessage: message,
      completedAt,
    });

    return deps.repository.update(collaboration.id, {
      status: "failed",
      currentStepKey: stepDef.key,
      errorMessage: message,
    });
  }

  let payload: CollaborationArtifactPayload;
  try {
    payload = parsePrimaryArtifact(stepDef.key, extractJsonObject(result.response));
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "The agent output did not match the required schema.";

    await deps.repository.updateStep(stepId, {
      status: "failed",
      agentRunId: result.executionId,
      responseText: result.response,
      toolActivity,
      errorMessage: message,
      completedAt,
    });

    return deps.repository.update(collaboration.id, {
      status: "failed",
      currentStepKey: stepDef.key,
      errorMessage: message,
    });
  }

  await deps.repository.upsertArtifact({
    collaborationId: collaboration.id,
    organizationId: collaboration.organizationId,
    stepId,
    artifactType: payload.artifactType,
    contributingAgentId: stepDef.agentId,
    payload: payload as unknown as Record<string, unknown>,
  });

  for (const extra of extraArtifactsFromPrimary(stepDef.key, payload)) {
    await deps.repository.upsertArtifact({
      collaborationId: collaboration.id,
      organizationId: collaboration.organizationId,
      stepId,
      artifactType: extra.artifactType,
      contributingAgentId: stepDef.agentId,
      payload: extra.payload as unknown as Record<string, unknown>,
    });
  }

  const workItems = workItemsFromArtifact(payload);
  if (workItems.length > 0) {
    await deps.repository.replaceWorkItems({
      collaborationId: collaboration.id,
      organizationId: collaboration.organizationId,
      stepId,
      items: workItems,
    });
  }

  await deps.repository.updateStep(stepId, {
    status: "completed",
    agentRunId: result.executionId,
    responseText: result.response,
    toolActivity,
    errorMessage: null,
    completedAt,
  });

  const latest = await requireCollaboration(deps.repository, collaboration.id);
  return finalizeIfIdle(latest, deps.repository);
}

async function finalizeIfIdle(
  record: CollaborationRecord,
  repository: CollaborationRepository,
): Promise<CollaborationRecord> {
  const hasRunning = record.steps.some((step) => step.status === "running");
  const hasFailed = record.steps.some((step) => step.status === "failed");
  const hasPending = record.steps.some((step) => step.status === "pending");

  if (hasRunning) {
    return record;
  }

  if (hasFailed) {
    const failed = record.steps.find((step) => step.status === "failed");
    if (record.status === "failed") {
      return record;
    }
    return repository.update(record.id, {
      status: "failed",
      currentStepKey: failed?.stepKey ?? record.currentStepKey,
      errorMessage: failed?.errorMessage ?? record.errorMessage,
    });
  }

  if (hasPending) {
    if (record.status === "running" || record.status === "pending") {
      return record;
    }
    return repository.update(record.id, { status: "running" });
  }

  const allCompleted = record.steps.every((step) => step.status === "completed");
  if (!allCompleted) {
    return record;
  }

  const consolidated = record.artifacts.find(
    (artifact) => artifact.artifactType === "consolidated_plan",
  );

  return repository.update(record.id, {
    status: "completed",
    currentStepKey: null,
    errorMessage: null,
    finalResult: consolidated?.payload ?? null,
    completedAt: record.completedAt ?? new Date().toISOString(),
  });
}

async function requireCollaboration(
  repository: CollaborationRepository,
  id: string,
): Promise<CollaborationRecord> {
  const record = await repository.get(id);
  if (!record) {
    throw new CollaborationOrchestratorError(
      "unknown_collaboration",
      "That collaboration does not exist.",
    );
  }
  return record;
}

export function participantName(
  definitionId: CollaborationAgentDefinitionId,
): string {
  return catalogEntryFor(definitionId)?.name ?? definitionId;
}

async function executeCollaborationWorkflowStep(params: {
  runtime: AgentRuntime;
  agentId: CollaborationAgentDefinitionId;
  stepKey: CollaborationStepDefinition["key"];
  prompt: string;
  purposeSubject: string;
  organizationId: string;
  databaseAgentId: string;
  collaborationId: string;
  workflowId: string;
}): Promise<AgentExecutionResult> {
  const workflow = params.runtime.mastra.getWorkflow(INTRODUCTORY_ROWING_DAY_WORKFLOW_ID);
  const run = await workflow.createRun();
  const requestContext = createSwingxRequestContext({
    executionId: run.runId,
    agentId: params.agentId,
    context: {
      organizationId: params.organizationId,
      databaseAgentId: params.databaseAgentId,
      metadata: {
        collaborationId: params.collaborationId,
        stepKey: params.stepKey,
        workflowId: params.workflowId,
        mastraRunId: run.runId,
        purposeSubject: params.purposeSubject,
      },
    },
    executeAgent: (request) => params.runtime.executeAgent(request),
  });

  const inputData: CollaborationWorkflowInput = {
    stepKey: params.stepKey,
    prompt: params.prompt,
    purposeSubject: params.purposeSubject,
    organizationId: params.organizationId,
    databaseAgentId: params.databaseAgentId,
    collaborationId: params.collaborationId,
    workflowId: params.workflowId,
    result: null,
  };

  const workflowResult = await run.start({
    inputData,
    requestContext,
  });

  if (workflowResult.status === "success" && workflowResult.result.result) {
    return workflowResult.result.result as AgentExecutionResult;
  }

  const message =
    workflowResult.status === "failed"
      ? workflowResult.error.message
      : "The collaboration workflow step did not finish.";

  const now = new Date().toISOString();
  return {
    executionId: run.runId,
    agentId: params.agentId,
    status: "failed",
    startedAt: now,
    completedAt: now,
    response: null,
    output: null,
    toolCalls: [],
    error: { code: "provider_api_error", message },
    provider: "mastra",
    model: "",
    usage: null,
    iterations: 0,
  };
}
