import "server-only";

import type { Mastra } from "@mastra/core";
import { z } from "zod";
import { ToolRegistry } from "@/lib/tools/registry";
import type { Clock } from "./clock";
import { systemClock } from "./clock";
import { AgentRuntimeError, toPublicError, type PublicAgentError } from "./errors";
import type { AgentLogger } from "./logger";
import { createConsoleAgentLogger, silentLogger } from "./logger";
import { MemoryExecutionPersistence } from "./persistence/memory";
import type { ExecutionPersistence, ExecutionRecord } from "./persistence/types";
import type { ModelProvider } from "./providers/types";
import { AgentRegistry } from "./registry";
import type {
  AgentDefinition,
  AgentExecutionResult,
  AgentExecutionStatus,
  ExecuteAgentRequest,
} from "./types";
import {
  adjacentPurposePreface,
  assessmentBlocksExecution,
  evaluatePurposeAlignment,
  formatPurposeResponse,
  loadPurposeContext,
  purposeAgentRefFromDefinition,
  purposeSubjectFromInput,
  type PurposeAssessment,
  type PurposeContext,
  type PurposeEvaluator,
} from "./purpose";
import { CONFIGURED_MISSION_FALLBACK } from "./purpose/config";
import { createSwingxMastra } from "@/mastra";
import { createScriptedMastraModel } from "@/mastra/scripted-model";
import { createSwingxRequestContext } from "@/mastra/context";
import {
  generateWithMastraAgent,
  mapMastraError,
  MastraHaltError,
} from "@/mastra/execute";

const executeRequestSchema = z.object({
  agentId: z.string().min(1),
  input: z.union([
    z.string().min(1),
    z.record(z.string(), z.unknown()),
  ]),
  context: z
    .object({
      organizationId: z.string().optional(),
      databaseAgentId: z.string().uuid().optional(),
      organizationalContext: z.unknown().optional(),
      metadata: z.record(z.string(), z.unknown()).optional(),
    })
    .optional(),
});

export type { ExecuteAgentRequest };

export interface AgentRuntimeDependencies {
  agents: AgentRegistry;
  tools: ToolRegistry;
  persistence: ExecutionPersistence;
  logger: AgentLogger;
  clock: Clock;
  mastra: Mastra;
  provider?: ModelProvider;
  providerFactory?: () => ModelProvider;
  evaluatePurpose?: PurposeEvaluator;
  loadPurposeContext?: () => Promise<PurposeContext>;
}

export interface AgentRuntimeOptions {
  agents?: AgentRegistry;
  tools?: ToolRegistry;
  persistence?: ExecutionPersistence;
  logger?: AgentLogger;
  clock?: Clock;
  provider?: ModelProvider;
  providerFactory?: () => ModelProvider;
  mastra?: Mastra;
  evaluatePurpose?: PurposeEvaluator;
  loadPurposeContext?: () => Promise<PurposeContext>;
}

export interface AgentRuntime {
  executeAgent(request: ExecuteAgentRequest): Promise<AgentExecutionResult>;
  mastra: Mastra;
  evaluatePurpose?: PurposeEvaluator;
  loadPurposeContext?: () => Promise<PurposeContext>;
}

function normalizeUserInput(input: string | Record<string, unknown>): string {
  if (typeof input === "string") {
    return input;
  }

  if (typeof input.message === "string" && input.message.trim().length > 0) {
    return input.message;
  }

  return JSON.stringify(input);
}

async function persistOrThrow(
  persistence: ExecutionPersistence,
  work: () => Promise<void>,
): Promise<void> {
  try {
    await work();
  } catch (error) {
    if (error instanceof AgentRuntimeError && error.code === "persistence_failure") {
      throw error;
    }

    throw new AgentRuntimeError(
      "persistence_failure",
      "Failed to persist agent execution state.",
      error,
    );
  }
}

function emptyResult(params: {
  executionId: string;
  definition: AgentDefinition;
  providerId: string;
  startedAt: string;
  status: AgentExecutionStatus;
  error: PublicAgentError | null;
}): AgentExecutionResult {
  return {
    executionId: params.executionId,
    agentId: params.definition.id,
    status: params.status,
    startedAt: params.startedAt,
    completedAt: null,
    response: null,
    output: null,
    toolCalls: [],
    error: params.error,
    provider: params.providerId,
    model: params.definition.model.model,
    usage: null,
    iterations: 0,
  };
}

function isAbortError(error: unknown): boolean {
  if (error instanceof AgentRuntimeError) {
    return error.code === "cancelled";
  }
  if (error instanceof Error && error.name === "AbortError") {
    return true;
  }
  const record = error && typeof error === "object" ? (error as { name?: string }) : null;
  return record?.name === "AbortError";
}

function fallbackPurposeContext(): PurposeContext {
  return {
    organizationName: "the organization",
    mission: CONFIGURED_MISSION_FALLBACK,
    missionSource: "configuration",
    goals: [],
    initiatives: [],
  };
}

function toPurposeView(assessment: PurposeAssessment) {
  return {
    outcome: assessment.outcome,
    explanation: assessment.explanation,
    alternative: assessment.alternative,
  };
}

export async function executeAgent(
  request: ExecuteAgentRequest,
  deps: AgentRuntimeDependencies,
): Promise<AgentExecutionResult> {
  const parsed = executeRequestSchema.safeParse({
    agentId: request.agentId,
    input: request.input,
    context: request.context,
  });

  if (!parsed.success) {
    throw new AgentRuntimeError(
      "invalid_input",
      parsed.error.issues.map((issue) => issue.message).join(" "),
    );
  }

  const definition = deps.agents.require(parsed.data.agentId);
  const started = deps.clock.now();
  const startedAt = started.toISOString();
  const executionId = crypto.randomUUID();
  const deadlineMs = started.getTime() + definition.execution.timeoutMs;
  const userInput = normalizeUserInput(parsed.data.input);
  const providerId = deps.provider?.id ?? definition.model.provider;

  const record: ExecutionRecord = {
    id: executionId,
    agentId: definition.id,
    status: "pending",
    startedAt,
    completedAt: null,
    input: parsed.data.input,
    organizationId: request.context?.organizationId,
    databaseAgentId: request.context?.databaseAgentId,
    result: null,
    error: null,
  };

  await persistOrThrow(deps.persistence, () => deps.persistence.create(record));

  deps.logger.log({
    level: "info",
    event: "execution.start",
    executionId,
    agentId: definition.id,
    provider: providerId,
    model: definition.model.model,
    status: "pending",
    details: { runtime: "mastra" },
  });

  let result = emptyResult({
    executionId,
    definition,
    providerId,
    startedAt,
    status: "running",
    error: null,
  });

  try {
    if (request.signal?.aborted) {
      throw new AgentRuntimeError("cancelled", "Agent execution was cancelled.");
    }

    await persistOrThrow(deps.persistence, () =>
      deps.persistence.update(executionId, { status: "running" }),
    );

    deps.logger.log({
      level: "info",
      event: "execution.running",
      executionId,
      agentId: definition.id,
      provider: providerId,
      model: definition.model.model,
      status: "running",
      details: { runtime: "mastra" },
    });

    let purposeAlignment: PurposeAssessment | null = null;
    let effectiveInput = userInput;

    if (deps.evaluatePurpose) {
      let purposeContext: PurposeContext;
      try {
        purposeContext = await (deps.loadPurposeContext ?? loadPurposeContext)();
      } catch {
        purposeContext = fallbackPurposeContext();
      }

      const subject =
        typeof request.context?.metadata?.purposeSubject === "string"
          ? request.context.metadata.purposeSubject
          : purposeSubjectFromInput(parsed.data.input);

      purposeAlignment = await evaluatePurposeAlignment(
        {
          request: subject,
          agent: purposeAgentRefFromDefinition(definition),
          context: purposeContext,
        },
        deps.evaluatePurpose,
      );

      deps.logger.log({
        level: "info",
        event: "execution.purpose",
        executionId,
        agentId: definition.id,
        provider: providerId,
        model: definition.model.model,
        status: "running",
        details: { runtime: "mastra", purposeOutcome: purposeAlignment.outcome },
      });

      if (assessmentBlocksExecution(purposeAlignment)) {
        const completedAt = deps.clock.now().toISOString();
        result = {
          executionId,
          agentId: definition.id,
          status: "completed",
          startedAt,
          completedAt,
          response: formatPurposeResponse(purposeAlignment, purposeContext),
          output: { purposeAlignment: toPurposeView(purposeAlignment) },
          toolCalls: [],
          error: null,
          provider: providerId,
          model: definition.model.model,
          usage: null,
          iterations: 0,
          purposeAlignment: toPurposeView(purposeAlignment),
        };
      } else if (purposeAlignment.outcome === "adjacent") {
        effectiveInput = `${adjacentPurposePreface(purposeAlignment, purposeContext)}\n\n${userInput}`;
      }
    }

    if (result.status === "running") {
      const agent = deps.mastra.getAgentById(definition.id);
      const requestContext = createSwingxRequestContext({
        executionId,
        agentId: definition.id,
        context: request.context,
        outputSchema: request.outputSchema,
      });

      const generated = await generateWithMastraAgent({
        agent,
        definition,
        userInput: effectiveInput,
        requestContext,
        outputSchema: request.outputSchema,
        enableStructuredOutput: !deps.provider,
        signal: request.signal,
      });

      if (deps.clock.now().getTime() > deadlineMs) {
        throw new AgentRuntimeError(
          "max_duration_reached",
          "Agent execution exceeded the configured duration.",
        );
      }

      const completedAt = deps.clock.now().toISOString();
      result = {
        executionId,
        agentId: definition.id,
        status: "completed",
        startedAt,
        completedAt,
        response: generated.response,
        output: generated.output,
        toolCalls: generated.toolCalls,
        error: null,
        provider: generated.provider === "xai" ? providerId : generated.provider,
        model: generated.model,
        usage: generated.usage,
        iterations: generated.iterations,
        purposeAlignment: purposeAlignment ? toPurposeView(purposeAlignment) : null,
      };
    }
  } catch (error) {
    const mapped = isAbortError(error)
      ? new AgentRuntimeError("cancelled", "Agent execution was cancelled.", error)
      : error instanceof AgentRuntimeError
        ? error
        : mapMastraError(error);
    const publicError = toPublicError(mapped);
    const status: AgentExecutionStatus =
      publicError.code === "cancelled" ? "cancelled" : "failed";
    const completedAt = deps.clock.now().toISOString();
    result = {
      ...result,
      status,
      completedAt,
      error: publicError,
      toolCalls: error instanceof MastraHaltError ? error.toolCalls : result.toolCalls,
      usage: error instanceof MastraHaltError ? error.usage : result.usage,
      iterations: error instanceof MastraHaltError ? error.iterations : result.iterations,
      response: error instanceof MastraHaltError ? error.response : result.response,
    };

    deps.logger.log({
      level: "error",
      event: "execution.failed",
      executionId,
      agentId: definition.id,
      provider: result.provider,
      model: definition.model.model,
      status,
      errorCode: publicError.code,
      iterations: result.iterations,
      details: { runtime: "mastra" },
    });
  }

  if (result.status === "completed") {
    deps.logger.log({
      level: "info",
      event: "execution.completed",
      executionId,
      agentId: definition.id,
      provider: result.provider,
      model: definition.model.model,
      status: result.status,
      iterations: result.iterations,
      durationMs: result.completedAt
        ? new Date(result.completedAt).getTime() - new Date(startedAt).getTime()
        : undefined,
      details: { runtime: "mastra" },
    });
  }

  try {
    await persistOrThrow(deps.persistence, () =>
      deps.persistence.update(executionId, {
        status: result.status,
        completedAt: result.completedAt,
        result,
        error: result.error,
      }),
    );
  } catch (error) {
    const publicError = toPublicError(error);
    return {
      ...result,
      status: "failed",
      completedAt: result.completedAt ?? deps.clock.now().toISOString(),
      error: publicError,
    };
  }

  return result;
}

export function createAgentRuntime(
  options: AgentRuntimeOptions = {},
): AgentRuntime {
  const agents = options.agents ?? new AgentRegistry();
  const tools = options.tools ?? new ToolRegistry();
  const logger = options.logger ?? createConsoleAgentLogger();
  const provider = options.provider ?? options.providerFactory?.();
  const mastra =
    options.mastra ??
    createSwingxMastra({
      definitions: agents.list(),
      tools,
      model: provider ? createScriptedMastraModel(provider) : undefined,
      silent: logger === silentLogger,
    });

  const deps: AgentRuntimeDependencies = {
    agents,
    tools,
    persistence: options.persistence ?? new MemoryExecutionPersistence(),
    logger,
    clock: options.clock ?? systemClock,
    mastra,
    provider,
    providerFactory: options.providerFactory,
    evaluatePurpose: options.evaluatePurpose,
    loadPurposeContext: options.loadPurposeContext,
  };

  return {
    mastra,
    evaluatePurpose: options.evaluatePurpose,
    loadPurposeContext: options.loadPurposeContext,
    executeAgent(request) {
      return executeAgent(request, deps);
    },
  };
}
