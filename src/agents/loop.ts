import { executeTool } from "@/lib/tools/execute";
import { zodToToolParameters } from "@/lib/tools/json-schema";
import { ToolRegistry } from "@/lib/tools/registry";
import { serializeToolOutput } from "@/lib/tools/serialize";
import type { ToolDefinition } from "@/lib/tools/types";
import type { Clock } from "./clock";
import { AgentRuntimeError } from "./errors";
import type { AgentLogger } from "./logger";
import type {
  ModelProvider,
  ProviderCompletionResponse,
  ProviderMessage,
  ProviderToolDefinition,
} from "./providers/types";
import type { AgentToolContext } from "@/lib/tools/types";
import type {
  AgentDefinition,
  TokenUsage,
  ToolCallRecord,
} from "./types";

export interface ToolLoopDependencies {
  provider: ModelProvider;
  tools: ToolRegistry;
  clock: Clock;
  logger: AgentLogger;
  signal?: AbortSignal;
}

export interface ToolLoopInput {
  definition: AgentDefinition;
  messages: ProviderMessage[];
  toolContext: AgentToolContext;
  deadlineMs: number;
}

export interface ToolLoopResult {
  response: string | null;
  output: unknown;
  toolCalls: ToolCallRecord[];
  usage: TokenUsage | null;
  iterations: number;
  providerResponseId: string | null;
}

export class ToolLoopHaltError extends AgentRuntimeError {
  readonly toolCalls: ToolCallRecord[];
  readonly usage: TokenUsage | null;
  readonly iterations: number;
  readonly response: string | null;

  constructor(
    code: AgentRuntimeError["code"],
    message: string,
    snapshot: {
      toolCalls: ToolCallRecord[];
      usage: TokenUsage | null;
      iterations: number;
      response: string | null;
    },
  ) {
    super(code, message);
    this.name = "ToolLoopHaltError";
    this.toolCalls = snapshot.toolCalls;
    this.usage = snapshot.usage;
    this.iterations = snapshot.iterations;
    this.response = snapshot.response;
  }
}

function remainingMs(deadlineMs: number, clock: Clock): number {
  return deadlineMs - clock.now().getTime();
}

function addUsage(
  current: TokenUsage | null,
  next: TokenUsage | undefined,
): TokenUsage | null {
  if (!next) {
    return current;
  }

  if (!current) {
    return { ...next };
  }

  return {
    promptTokens: current.promptTokens + next.promptTokens,
    completionTokens: current.completionTokens + next.completionTokens,
    totalTokens: current.totalTokens + next.totalTokens,
  };
}

function authorizedTools(
  definition: AgentDefinition,
  registry: ToolRegistry,
): ToolDefinition[] {
  return definition.tools.map((name) => {
    if (!registry.has(name)) {
      throw new AgentRuntimeError(
        "unknown_tool",
        `Agent ${definition.id} references unregistered tool ${name}.`,
      );
    }
    return registry.require(name);
  });
}

function toProviderTools(tools: ToolDefinition[]): ProviderToolDefinition[] {
  return tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    parameters: zodToToolParameters(tool.inputSchema),
  }));
}

function ensureWithinBudget(
  deadlineMs: number,
  clock: Clock,
  halt: (code: AgentRuntimeError["code"], message: string) => never,
  signal?: AbortSignal,
): void {
  if (signal?.aborted) {
    halt("cancelled", "Agent execution was cancelled.");
  }

  if (remainingMs(deadlineMs, clock) <= 0) {
    halt(
      "max_duration_reached",
      "Agent execution exceeded the configured duration.",
    );
  }
}

function parseFinalOutput(
  definition: AgentDefinition,
  content: string | null,
): unknown {
  if (!definition.outputSchema) {
    return content;
  }

  if (!content) {
    throw new AgentRuntimeError(
      "output_validation_failed",
      "The agent produced no content to validate against its output schema.",
    );
  }

  let parsed: unknown = content;
  try {
    parsed = JSON.parse(content) as unknown;
  } catch {
    throw new AgentRuntimeError(
      "output_validation_failed",
      "The agent response was not valid JSON for the output schema.",
    );
  }

  const result = definition.outputSchema.safeParse(parsed);
  if (!result.success) {
    throw new AgentRuntimeError(
      "output_validation_failed",
      "The agent response did not match its output schema.",
    );
  }

  return result.data;
}

export async function runToolCallingLoop(
  input: ToolLoopInput,
  deps: ToolLoopDependencies,
): Promise<ToolLoopResult> {
  const tools = authorizedTools(input.definition, deps.tools);
  const providerTools = toProviderTools(tools);
  const authorizedNames = new Set(tools.map((tool) => tool.name));
  const messages = [...input.messages];
  const toolCalls: ToolCallRecord[] = [];
  let usage: TokenUsage | null = null;
  let iterations = 0;
  let lastResponse: ProviderCompletionResponse | null = null;

  const maxIterations = input.definition.execution.maxIterations;

  const halt = (
    code: AgentRuntimeError["code"],
    message: string,
  ): never => {
    throw new ToolLoopHaltError(code, message, {
      toolCalls,
      usage,
      iterations,
      response: lastResponse?.message.content ?? null,
    });
  };

  while (iterations < maxIterations) {
    ensureWithinBudget(input.deadlineMs, deps.clock, halt, deps.signal);
    iterations += 1;

    deps.logger.log({
      level: "info",
      event: "model.iteration.start",
      executionId: input.toolContext.executionId,
      agentId: input.definition.id,
      provider: deps.provider.id,
      model: input.definition.model.model,
      iterations,
    });

    const response = await deps.provider.complete({
      model: input.definition.model.model,
      messages,
      tools: providerTools.length > 0 ? providerTools : undefined,
      temperature: input.definition.model.temperature,
      maxOutputTokens: input.definition.model.maxOutputTokens,
      timeoutMs: Math.max(1, remainingMs(input.deadlineMs, deps.clock)),
      signal: deps.signal,
    });

    ensureWithinBudget(input.deadlineMs, deps.clock, halt, deps.signal);

    lastResponse = response;
    usage = addUsage(usage, response.usage);

    const requestedCalls = response.message.toolCalls;
    if (requestedCalls.length === 0) {
      const content = response.message.content;
      return {
        response: content,
        output: parseFinalOutput(input.definition, content),
        toolCalls,
        usage,
        iterations,
        providerResponseId: response.id,
      };
    }

    messages.push({
      role: "assistant",
      content: response.message.content,
      toolCalls: requestedCalls,
    });

    for (const call of requestedCalls) {
      ensureWithinBudget(input.deadlineMs, deps.clock, halt, deps.signal);

      if (!authorizedNames.has(call.name)) {
        halt(
          "unknown_tool",
          `Agent ${input.definition.id} is not authorized to call tool ${call.name}.`,
        );
      }

      const tool = deps.tools.require(call.name);
      const startedAt = deps.clock.now();
      deps.logger.log({
        level: "info",
        event: "tool.execution.start",
        executionId: input.toolContext.executionId,
        agentId: input.definition.id,
        toolName: call.name,
        toolCallId: call.id,
      });

      const outcome = await executeTool(tool, call.arguments, input.toolContext);
      const completedAt = deps.clock.now();
      const durationMs = Math.max(0, completedAt.getTime() - startedAt.getTime());
      const record: ToolCallRecord = {
        id: call.id,
        name: call.name,
        arguments: call.arguments,
        result: outcome.ok ? outcome.data : outcome.error,
        status: outcome.ok ? "succeeded" : "failed",
        startedAt: startedAt.toISOString(),
        completedAt: completedAt.toISOString(),
        durationMs,
        error: outcome.ok ? undefined : outcome.error,
      };
      toolCalls.push(record);

      deps.logger.log({
        level: outcome.ok ? "info" : "warn",
        event: "tool.execution.finish",
        executionId: input.toolContext.executionId,
        agentId: input.definition.id,
        toolName: call.name,
        toolCallId: call.id,
        durationMs,
        errorCode: outcome.ok ? undefined : outcome.error.code,
      });

      messages.push({
        role: "tool",
        toolCallId: call.id,
        name: call.name,
        content: serializeToolOutput(outcome.ok ? outcome.data : outcome.error),
      });
    }
  }

  deps.logger.log({
    level: "error",
    event: "execution.max_iterations",
    executionId: input.toolContext.executionId,
    agentId: input.definition.id,
    iterations,
    provider: lastResponse ? deps.provider.id : undefined,
    model: input.definition.model.model,
  });

  return halt(
    "max_iterations_reached",
    `Agent ${input.definition.id} reached the maximum of ${maxIterations} model iterations.`,
  );
}
