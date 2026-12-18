import "server-only";

import { z } from "zod";
import { ToolRegistry } from "@/lib/tools/registry";
import type { Clock } from "./clock";
import { systemClock } from "./clock";
import { AgentRuntimeError, toPublicError, type PublicAgentError } from "./errors";
import { runToolCallingLoop, ToolLoopHaltError } from "./loop";
import type { AgentLogger } from "./logger";
import { createConsoleAgentLogger } from "./logger";
import { MemoryExecutionPersistence } from "./persistence/memory";
import type { ExecutionPersistence, ExecutionRecord } from "./persistence/types";
import { createXaiProvider } from "./providers/xai";
import type { ModelProvider, ProviderMessage } from "./providers/types";
import { AgentRegistry } from "./registry";
import type { AgentToolContext } from "@/lib/tools/types";
import type {
  AgentDefinition,
  AgentExecutionContext,
  AgentExecutionResult,
  AgentExecutionStatus,
} from "./types";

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

export interface ExecuteAgentRequest {
  agentId: string;
  input: string | Record<string, unknown>;
  context?: AgentExecutionContext;
  signal?: AbortSignal;
}

export interface AgentRuntimeDependencies {
  agents: AgentRegistry;
  tools: ToolRegistry;
  persistence: ExecutionPersistence;
  logger: AgentLogger;
  clock: Clock;
  provider?: ModelProvider;
  providerFactory?: () => ModelProvider;
}

export interface AgentRuntimeOptions {
  agents?: AgentRegistry;
  tools?: ToolRegistry;
  persistence?: ExecutionPersistence;
  logger?: AgentLogger;
  clock?: Clock;
  provider?: ModelProvider;
  providerFactory?: () => ModelProvider;
}

export interface AgentRuntime {
  executeAgent(request: ExecuteAgentRequest): Promise<AgentExecutionResult>;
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

function buildMessages(
  definition: AgentDefinition,
  userInput: string,
  context: AgentExecutionContext | undefined,
): ProviderMessage[] {
  let instructions = definition.instructions;
  instructions +=
    "\n\nUse only registered tools. Do not invent organizational facts. If required information is missing, say so.";

  if (context?.organizationalContext !== undefined) {
    instructions += `\n\nShared organizational context:\n${JSON.stringify(context.organizationalContext)}`;
  }

  return [
    { role: "system", content: instructions },
    { role: "user", content: userInput },
  ];
}

function resolveProvider(
  definition: AgentDefinition,
  deps: AgentRuntimeDependencies,
): ModelProvider {
  if (deps.provider) {
    return deps.provider;
  }

  if (deps.providerFactory) {
    return deps.providerFactory();
  }

  if (definition.model.provider !== "xai") {
    throw new AgentRuntimeError(
      "invalid_provider_config",
      `Unsupported model provider: ${definition.model.provider}`,
    );
  }

  return createXaiProvider({ model: definition.model.model });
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
    provider: definition.model.provider,
    model: definition.model.model,
    status: "pending",
  });

  let result = emptyResult({
    executionId,
    definition,
    providerId: definition.model.provider,
    startedAt,
    status: "running",
    error: null,
  });

  const toolContext: AgentToolContext = {
    executionId,
    agentId: definition.id,
    organizationId: request.context?.organizationId,
    organizationalContext: request.context?.organizationalContext,
    metadata: request.context?.metadata,
  };

  try {
    const provider = resolveProvider(definition, deps);
    result = { ...result, provider: provider.id };

    await persistOrThrow(deps.persistence, () =>
      deps.persistence.update(executionId, { status: "running" }),
    );

    deps.logger.log({
      level: "info",
      event: "execution.running",
      executionId,
      agentId: definition.id,
      provider: provider.id,
      model: definition.model.model,
      status: "running",
    });

    const loopResult = await runToolCallingLoop(
      {
        definition,
        messages: buildMessages(definition, userInput, request.context),
        toolContext,
        deadlineMs,
      },
      {
        provider,
        tools: deps.tools,
        clock: deps.clock,
        logger: deps.logger,
        signal: request.signal,
      },
    );

    const completedAt = deps.clock.now().toISOString();
    result = {
      executionId,
      agentId: definition.id,
      status: "completed",
      startedAt,
      completedAt,
      response: loopResult.response,
      output: loopResult.output,
      toolCalls: loopResult.toolCalls,
      error: null,
      provider: provider.id,
      model: definition.model.model,
      usage: loopResult.usage,
      iterations: loopResult.iterations,
    };
  } catch (error) {
    const publicError = toPublicError(error);
    const status: AgentExecutionStatus =
      publicError.code === "cancelled" ? "cancelled" : "failed";
    const completedAt = deps.clock.now().toISOString();
    result = {
      ...result,
      status,
      completedAt,
      error: publicError,
      toolCalls:
        error instanceof ToolLoopHaltError ? error.toolCalls : result.toolCalls,
      usage: error instanceof ToolLoopHaltError ? error.usage : result.usage,
      iterations:
        error instanceof ToolLoopHaltError ? error.iterations : result.iterations,
      response:
        error instanceof ToolLoopHaltError ? error.response : result.response,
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
  const deps: AgentRuntimeDependencies = {
    agents: options.agents ?? new AgentRegistry(),
    tools: options.tools ?? new ToolRegistry(),
    persistence: options.persistence ?? new MemoryExecutionPersistence(),
    logger: options.logger ?? createConsoleAgentLogger(),
    clock: options.clock ?? systemClock,
    provider: options.provider,
    providerFactory: options.providerFactory,
  };

  return {
    executeAgent(request) {
      return executeAgent(request, deps);
    },
  };
}
