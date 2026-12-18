import "server-only";

import OpenAI from "openai";
import type { TokenUsage } from "../types";
import { AgentRuntimeError } from "../errors";
import {
  loadXaiProviderConfig,
  type XaiProviderConfig,
  type XaiProviderConfigInput,
} from "./config";
import type {
  ModelProvider,
  ProviderCompletionRequest,
  ProviderCompletionResponse,
  ProviderFinishReason,
  ProviderMessage,
  ProviderToolCall,
  ProviderToolDefinition,
} from "./types";

interface XaiFunctionCallItem {
  type: "function_call";
  call_id?: string;
  id?: string;
  name?: string;
  arguments?: string;
}

interface XaiFunctionCallOutputItem {
  type: "function_call_output";
  call_id: string;
  output: string;
}

interface XaiMessageItem {
  type?: "message";
  role: "system" | "user" | "assistant";
  content: string;
}

type XaiInputItem =
  | XaiMessageItem
  | XaiFunctionCallItem
  | XaiFunctionCallOutputItem;

export interface XaiResponsesCreateParams {
  model: string;
  instructions?: string;
  input: XaiInputItem[];
  tools?: Array<{
    type: "function";
    name: string;
    description: string;
    parameters: Record<string, unknown>;
    strict: boolean;
  }>;
  temperature?: number;
  max_output_tokens?: number;
  parallel_tool_calls?: boolean;
}

export interface XaiResponsesClient {
  responses: {
    create(
      body: XaiResponsesCreateParams,
      options?: { timeout?: number; signal?: AbortSignal },
    ): Promise<unknown>;
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function asNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

export function extractSystemInstructions(messages: ProviderMessage[]): string {
  return messages
    .filter((message) => message.role === "system")
    .map((message) => message.content)
    .join("\n\n");
}

export function toXaiInputItems(messages: ProviderMessage[]): XaiInputItem[] {
  const items: XaiInputItem[] = [];

  for (const message of messages) {
    if (message.role === "system") {
      continue;
    }

    if (message.role === "user") {
      items.push({ role: "user", content: message.content });
      continue;
    }

    if (message.role === "assistant") {
      if (message.toolCalls && message.toolCalls.length > 0) {
        for (const toolCall of message.toolCalls) {
          items.push({
            type: "function_call",
            call_id: toolCall.id,
            name: toolCall.name,
            arguments: toolCall.arguments,
          });
        }
      }

      if (message.content) {
        items.push({
          role: "assistant",
          content: message.content,
        });
      }
      continue;
    }

    items.push({
      type: "function_call_output",
      call_id: message.toolCallId,
      output: message.content,
    });
  }

  return items;
}

export function toXaiTools(
  tools: ProviderToolDefinition[] | undefined,
): XaiResponsesCreateParams["tools"] {
  if (!tools || tools.length === 0) {
    return undefined;
  }

  return tools.map((tool) => ({
    type: "function" as const,
    name: tool.name,
    description: tool.description,
    parameters: tool.parameters,
    strict: false,
  }));
}

export function buildXaiRequest(
  request: ProviderCompletionRequest,
): XaiResponsesCreateParams {
  const instructions = extractSystemInstructions(request.messages);
  const body: XaiResponsesCreateParams = {
    model: request.model,
    input: toXaiInputItems(request.messages),
    parallel_tool_calls: true,
  };

  if (instructions.length > 0) {
    body.instructions = instructions;
  }

  const tools = toXaiTools(request.tools);
  if (tools) {
    body.tools = tools;
  }

  if (request.temperature !== undefined) {
    body.temperature = request.temperature;
  }

  if (request.maxOutputTokens !== undefined) {
    body.max_output_tokens = request.maxOutputTokens;
  }

  return body;
}

function readOutputText(content: unknown): string | null {
  if (typeof content === "string" && content.length > 0) {
    return content;
  }

  if (!Array.isArray(content)) {
    return null;
  }

  const parts: string[] = [];
  for (const part of content) {
    if (!isRecord(part)) {
      continue;
    }
    const text = asString(part.text);
    if (text) {
      parts.push(text);
    }
  }

  return parts.length > 0 ? parts.join("") : null;
}

function parseToolCalls(output: unknown): ProviderToolCall[] {
  if (!Array.isArray(output)) {
    return [];
  }

  const toolCalls: ProviderToolCall[] = [];
  for (const item of output) {
    if (!isRecord(item) || item.type !== "function_call") {
      continue;
    }

    const id = asString(item.call_id) ?? asString(item.id);
    const name = asString(item.name);
    const args = asString(item.arguments);
    if (!id || !name || args === undefined) {
      throw new AgentRuntimeError(
        "invalid_model_response",
        "The model returned a malformed tool call.",
      );
    }

    toolCalls.push({ id, name, arguments: args });
  }

  return toolCalls;
}

function parseUsage(value: unknown): TokenUsage | undefined {
  if (!isRecord(value)) {
    return undefined;
  }

  const promptTokens = asNumber(value.input_tokens) ?? asNumber(value.prompt_tokens);
  const completionTokens =
    asNumber(value.output_tokens) ?? asNumber(value.completion_tokens);
  const totalTokens =
    asNumber(value.total_tokens) ??
    (promptTokens !== undefined && completionTokens !== undefined
      ? promptTokens + completionTokens
      : undefined);

  if (
    promptTokens === undefined ||
    completionTokens === undefined ||
    totalTokens === undefined
  ) {
    return undefined;
  }

  return { promptTokens, completionTokens, totalTokens };
}

function inferFinishReason(
  toolCalls: ProviderToolCall[],
  raw: Record<string, unknown>,
): ProviderFinishReason {
  if (toolCalls.length > 0) {
    return "tool_calls";
  }

  const status = asString(raw.status);
  if (status === "incomplete") {
    return "length";
  }

  return "stop";
}

export function parseXaiResponse(
  raw: unknown,
  fallbackModel: string,
): ProviderCompletionResponse {
  if (!isRecord(raw)) {
    throw new AgentRuntimeError(
      "invalid_model_response",
      "The model returned an empty or invalid response.",
    );
  }

  const toolCalls = parseToolCalls(raw.output);
  const outputText =
    asString(raw.output_text) ??
    (Array.isArray(raw.output)
      ? raw.output
          .map((item) =>
            isRecord(item) && (item.type === "message" || item.role === "assistant")
              ? readOutputText(item.content)
              : null,
          )
          .filter((value): value is string => Boolean(value))
          .join("")
      : null);

  const content = outputText && outputText.length > 0 ? outputText : null;

  if (!content && toolCalls.length === 0) {
    throw new AgentRuntimeError(
      "invalid_model_response",
      "The model returned neither text nor tool calls.",
    );
  }

  return {
    id: asString(raw.id) ?? "xai-response",
    model: asString(raw.model) ?? fallbackModel,
    finishReason: inferFinishReason(toolCalls, raw),
    message: {
      role: "assistant",
      content,
      toolCalls,
    },
    usage: parseUsage(raw.usage),
  };
}

export function mapXaiError(error: unknown): AgentRuntimeError {
  if (error instanceof AgentRuntimeError) {
    return error;
  }

  const record = isRecord(error) ? error : {};
  const status = asNumber(record.status);
  const name = asString(record.name) ?? "";
  const message = error instanceof Error ? error.message : "xAI request failed.";
  const lowered = `${name} ${message}`.toLowerCase();

  if (status === 401 || status === 403 || name === "AuthenticationError") {
    return new AgentRuntimeError(
      "invalid_provider_config",
      "The xAI API rejected the configured credentials.",
      error,
    );
  }

  if (status === 429 || name === "RateLimitError" || lowered.includes("rate limit")) {
    return new AgentRuntimeError(
      "provider_rate_limit",
      "The xAI API rate limit was reached.",
      error,
    );
  }

  if (
    name === "APIConnectionTimeoutError" ||
    lowered.includes("timeout") ||
    lowered.includes("timed out")
  ) {
    return new AgentRuntimeError(
      "provider_timeout",
      "The xAI API request timed out.",
      error,
    );
  }

  return new AgentRuntimeError(
    "provider_api_error",
    "The xAI API request failed.",
    error,
  );
}

export class XaiProvider implements ModelProvider {
  readonly id = "xai";

  constructor(
    private readonly client: XaiResponsesClient,
    private readonly config: XaiProviderConfig,
  ) {}

  async complete(
    request: ProviderCompletionRequest,
  ): Promise<ProviderCompletionResponse> {
    const body = buildXaiRequest({
      ...request,
      model: request.model || this.config.model,
    });

    try {
      const raw = await this.client.responses.create(body, {
        timeout: request.timeoutMs ?? this.config.timeoutMs,
        signal: request.signal,
      });
      return parseXaiResponse(raw, body.model);
    } catch (error) {
      throw mapXaiError(error);
    }
  }
}

export function createXaiClient(config: XaiProviderConfig): XaiResponsesClient {
  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseUrl,
    timeout: config.timeoutMs,
    maxRetries: 0,
  });

  return {
    responses: {
      create(body, options) {
        return client.responses.create(
          body as unknown as OpenAI.Responses.ResponseCreateParams,
          options,
        );
      },
    },
  };
}

export function createXaiProvider(
  input: XaiProviderConfigInput = {},
): XaiProvider {
  const config = loadXaiProviderConfig(input);
  return new XaiProvider(createXaiClient(config), config);
}
