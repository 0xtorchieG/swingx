import type { TokenUsage } from "../types";

export type ProviderMessageRole = "system" | "user" | "assistant" | "tool";

export interface ProviderToolCall {
  id: string;
  name: string;
  arguments: string;
}

export type ProviderMessage =
  | { role: "system"; content: string }
  | { role: "user"; content: string }
  | {
      role: "assistant";
      content: string | null;
      toolCalls?: ProviderToolCall[];
    }
  | {
      role: "tool";
      toolCallId: string;
      name: string;
      content: string;
    };

export interface ProviderToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export type ProviderFinishReason =
  | "stop"
  | "tool_calls"
  | "length"
  | "content_filter"
  | "unknown";

export interface ProviderCompletionRequest {
  model: string;
  messages: ProviderMessage[];
  tools?: ProviderToolDefinition[];
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export interface ProviderAssistantMessage {
  role: "assistant";
  content: string | null;
  toolCalls: ProviderToolCall[];
}

export interface ProviderCompletionResponse {
  id: string;
  model: string;
  finishReason: ProviderFinishReason;
  message: ProviderAssistantMessage;
  usage?: TokenUsage;
}

export interface ModelProvider {
  readonly id: string;
  complete(
    request: ProviderCompletionRequest,
  ): Promise<ProviderCompletionResponse>;
}
