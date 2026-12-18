import type { Agent } from "@mastra/core/agent";
import type { RequestContext } from "@mastra/core/request-context";
import type { z } from "zod";
import { AgentRuntimeError } from "@/agents/errors";
import type {
  AgentDefinition,
  TokenUsage,
  ToolCallRecord,
} from "@/agents/types";
import { extractJsonObject } from "@/agents/collaboration/parse";

const EMPTY_RESPONSE_MESSAGE = "The model returned neither text nor tool calls.";

interface MastraToolPayload {
  toolCallId?: string;
  toolName?: string;
  args?: unknown;
  result?: unknown;
}

interface MastraToolChunk {
  payload?: MastraToolPayload;
}

interface MastraUsage {
  inputTokens?: number;
  outputTokens?: number;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

interface MastraGenerateResult {
  text?: string;
  object?: unknown;
  toolCalls?: MastraToolChunk[];
  toolResults?: MastraToolChunk[];
  steps?: unknown[];
  totalUsage?: MastraUsage;
  usage?: MastraUsage;
  finishReason?: string;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : null;
}

function isSwingxToolFailure(result: unknown): result is {
  ok: false;
  error: { code: NonNullable<ToolCallRecord["error"]>["code"]; message: string };
} {
  const record = asRecord(result);
  if (!record || record.ok !== false) {
    return false;
  }
  const error = asRecord(record.error);
  return Boolean(error && typeof error.code === "string" && typeof error.message === "string");
}

function isMastraValidationError(result: unknown): result is {
  error: true;
  message: string;
} {
  const record = asRecord(result);
  return Boolean(record && record.error === true && typeof record.message === "string");
}

function toUsage(usage: MastraUsage | undefined): TokenUsage | null {
  if (!usage) {
    return null;
  }

  const promptTokens = usage.promptTokens ?? usage.inputTokens;
  const completionTokens = usage.completionTokens ?? usage.outputTokens;
  const totalTokens =
    usage.totalTokens ??
    (promptTokens !== undefined && completionTokens !== undefined
      ? promptTokens + completionTokens
      : undefined);

  if (
    promptTokens === undefined ||
    completionTokens === undefined ||
    totalTokens === undefined
  ) {
    return null;
  }

  return { promptTokens, completionTokens, totalTokens };
}

function mapToolCalls(
  generateResult: MastraGenerateResult,
  startedAt: string,
  completedAt: string,
): ToolCallRecord[] {
  const resultsById = new Map<string, unknown>();
  for (const chunk of generateResult.toolResults ?? []) {
    const id = chunk.payload?.toolCallId;
    if (id) {
      resultsById.set(id, chunk.payload?.result);
    }
  }

  return (generateResult.toolCalls ?? []).flatMap((chunk, index) => {
    const payload = chunk.payload;
    if (!payload?.toolName) {
      return [];
    }

    const id = payload.toolCallId ?? `tool-${index}`;
    const result = resultsById.get(id);
    const swingxFailure = isSwingxToolFailure(result);
    const validationFailure = isMastraValidationError(result);
    const error = swingxFailure
      ? result.error
      : validationFailure
        ? {
            code: "malformed_tool_arguments" as const,
            message: result.message,
          }
        : undefined;

    return [
      {
        id,
        name: payload.toolName,
        arguments: payload.args,
        result: swingxFailure ? result.error : (result ?? null),
        status: error ? "failed" : "succeeded",
        startedAt,
        completedAt,
        durationMs: 0,
        error,
      } satisfies ToolCallRecord,
    ];
  });
}

function isEmptyModelResponse(error: unknown): boolean {
  if (error instanceof AgentRuntimeError) {
    return (
      error.code === "invalid_model_response" &&
      error.message === EMPTY_RESPONSE_MESSAGE
    );
  }

  return error instanceof Error && error.message === EMPTY_RESPONSE_MESSAGE;
}

function hasUsableOutput(result: MastraGenerateResult): boolean {
  if (result.object !== undefined && result.object !== null) {
    return true;
  }
  if (typeof result.text === "string" && result.text.trim().length > 0) {
    return true;
  }
  return (result.toolCalls?.length ?? 0) > 0;
}

function finishAsMaxIterations(
  definition: AgentDefinition,
  result: MastraGenerateResult,
): boolean {
  const steps = result.steps?.length ?? 0;
  if (steps < definition.execution.maxIterations) {
    return false;
  }

  const hasFinalAnswer =
    (typeof result.text === "string" && result.text.trim().length > 0) ||
    (result.object !== undefined && result.object !== null);
  return !hasFinalAnswer;
}

export class MastraHaltError extends AgentRuntimeError {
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
    this.name = "MastraHaltError";
    this.toolCalls = snapshot.toolCalls;
    this.usage = snapshot.usage;
    this.iterations = snapshot.iterations;
    this.response = snapshot.response;
  }
}

export function mapMastraError(error: unknown): AgentRuntimeError {
  if (error instanceof AgentRuntimeError) {
    return error;
  }

  const record = asRecord(error);
  const name = typeof record?.name === "string" ? record.name : "";
  const message = error instanceof Error ? error.message : "Mastra agent execution failed.";
  const lowered = `${name} ${message}`.toLowerCase();

  if (
    lowered.includes("abort") ||
    lowered.includes("cancelled") ||
    name === "AbortError"
  ) {
    return new AgentRuntimeError("cancelled", "Agent execution was cancelled.", error);
  }

  if (lowered.includes("timeout") || lowered.includes("timed out")) {
    return new AgentRuntimeError(
      "provider_timeout",
      "The xAI API request timed out.",
      error,
    );
  }

  if (lowered.includes("xai_api_key") || lowered.includes("api key")) {
    return new AgentRuntimeError(
      "missing_api_key",
      "XAI_API_KEY is not configured.",
      error,
    );
  }

  if (lowered.includes("rate limit") || lowered.includes("429")) {
    return new AgentRuntimeError(
      "provider_rate_limit",
      "The xAI API rate limit was reached.",
      error,
    );
  }

  if (
    lowered.includes("unknown tool") ||
    lowered.includes("not authorized") ||
    lowered.includes("is not a function")
  ) {
    return new AgentRuntimeError("unknown_tool", message, error);
  }

  if (lowered.includes("maximum") && lowered.includes("step")) {
    return new AgentRuntimeError(
      "max_iterations_reached",
      "Agent execution reached the maximum number of model iterations.",
      error,
    );
  }

  return new AgentRuntimeError("provider_api_error", "The xAI API request failed.", error);
}

export async function generateWithMastraAgent(params: {
  agent: Agent;
  definition: AgentDefinition;
  userInput: string;
  requestContext: RequestContext;
  outputSchema?: z.ZodType;
  enableStructuredOutput?: boolean;
  signal?: AbortSignal;
  emptyResponseRetries?: number;
}): Promise<{
  response: string | null;
  output: unknown;
  toolCalls: ToolCallRecord[];
  usage: TokenUsage | null;
  iterations: number;
  provider: string;
  model: string;
  finishReason: string | null;
}> {
  const startedAt = new Date().toISOString();
  const timeout = AbortSignal.timeout(params.definition.execution.timeoutMs);
  const abortSignal = params.signal
    ? AbortSignal.any([params.signal, timeout])
    : timeout;

  const retries = params.emptyResponseRetries ?? 1;
  let last: MastraGenerateResult | null = null;

  const generateOptions = {
    requestContext: params.requestContext,
    maxSteps: params.definition.execution.maxIterations,
    abortSignal,
    modelSettings: {
      temperature: params.definition.model.temperature,
      maxOutputTokens: params.definition.model.maxOutputTokens,
    },
  };

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const generated = (params.outputSchema &&
      params.enableStructuredOutput !== false
        ? await params.agent.generate(params.userInput, {
            ...generateOptions,
            structuredOutput: {
              schema: params.outputSchema,
              jsonPromptInjection: "system",
              errorStrategy: "strict",
            },
          })
        : await params.agent.generate(
            params.userInput,
            generateOptions,
          )) as MastraGenerateResult;

      last = generated;
      if (hasUsableOutput(generated) || attempt >= retries) {
        break;
      }
    } catch (error) {
      if (isEmptyModelResponse(error) && attempt < retries) {
        continue;
      }
      throw error;
    }
  }

  if (!last || !hasUsableOutput(last)) {
    throw new AgentRuntimeError("invalid_model_response", EMPTY_RESPONSE_MESSAGE);
  }

  const completedAt = new Date().toISOString();
  const toolCalls = mapToolCalls(last, startedAt, completedAt);
  const usage = toUsage(last.totalUsage ?? last.usage);
  const iterations = Math.max(1, last.steps?.length ?? 1);

  if (finishAsMaxIterations(params.definition, last) && !last.text && last.object == null) {
    throw new MastraHaltError(
      "max_iterations_reached",
      `Agent ${params.definition.id} reached the maximum of ${params.definition.execution.maxIterations} model iterations.`,
      {
        toolCalls,
        usage,
        iterations,
        response: last.text ?? null,
      },
    );
  }

  const objectOutput = last.object;
  let response: string | null =
    typeof last.text === "string" && last.text.trim().length > 0 ? last.text : null;

  if (objectOutput !== undefined && objectOutput !== null) {
    response = JSON.stringify(objectOutput);
  } else if (params.outputSchema && response) {
    try {
      const parsed = extractJsonObject(response);
      const validated = params.outputSchema.safeParse(parsed);
      if (!validated.success) {
        throw new AgentRuntimeError(
          "output_validation_failed",
          "The agent response did not match its output schema.",
        );
      }
      response = JSON.stringify(validated.data);
    } catch (error) {
      if (error instanceof AgentRuntimeError) {
        throw error;
      }
      throw new AgentRuntimeError(
        "output_validation_failed",
        "The agent produced no content to validate against its output schema.",
      );
    }
  }

  return {
    response,
    output: objectOutput ?? response,
    toolCalls,
    usage,
    iterations,
    provider: params.definition.model.provider,
    model: params.definition.model.model,
    finishReason: last.finishReason ?? null,
  };
}
