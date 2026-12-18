import type { MastraModelConfig } from "@mastra/core/llm";
import { AgentRuntimeError } from "@/agents/errors";
import { DEFAULT_XAI_MODEL } from "@/agents/providers/config";
import type {
  ModelProvider,
  ProviderCompletionRequest,
  ProviderCompletionResponse,
  ProviderMessage,
  ProviderToolDefinition,
} from "@/agents/providers/types";
import type { TokenUsage } from "@/agents/types";

interface PromptPart {
  type?: string;
  text?: string;
  toolCallId?: string;
  toolName?: string;
  input?: unknown;
  output?: unknown;
  result?: unknown;
  value?: unknown;
}

interface PromptMessage {
  role: string;
  content: string | PromptPart[];
}

interface FunctionTool {
  type?: string;
  name?: string;
  description?: string;
  inputSchema?: unknown;
}

interface ModelCallOptions {
  prompt: PromptMessage[];
  tools?: FunctionTool[];
  temperature?: number;
  maxOutputTokens?: number;
  abortSignal?: AbortSignal;
}

function textFromParts(content: string | PromptPart[]): string {
  if (typeof content === "string") {
    return content;
  }

  return content
    .filter((part) => part.type === "text" && typeof part.text === "string")
    .map((part) => part.text ?? "")
    .join("");
}

function jsonString(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }
  return JSON.stringify(value ?? {});
}

function toolResultContent(part: PromptPart): string {
  if (typeof part.value === "string") {
    return part.value;
  }
  if (part.output && typeof part.output === "object") {
    const output = part.output as PromptPart;
    if (typeof output.value === "string") {
      return output.value;
    }
    if (output.value !== undefined) {
      return jsonString(output.value);
    }
  }
  if (part.result !== undefined) {
    return jsonString(part.result);
  }
  return jsonString(part.output ?? {});
}

function toProviderMessages(prompt: PromptMessage[]): ProviderMessage[] {
  const messages: ProviderMessage[] = [];

  for (const message of prompt) {
    if (message.role === "system") {
      messages.push({
        role: "system",
        content: typeof message.content === "string" ? message.content : textFromParts(message.content),
      });
      continue;
    }

    if (message.role === "user") {
      messages.push({
        role: "user",
        content: textFromParts(message.content),
      });
      continue;
    }

    if (message.role === "assistant") {
      const parts = Array.isArray(message.content) ? message.content : [];
      const toolCalls = parts
        .filter((part) => part.type === "tool-call")
        .map((part) => ({
          id: part.toolCallId ?? "tool-call",
          name: part.toolName ?? "unknown",
          arguments: jsonString(part.input),
        }));
      const content = textFromParts(message.content);
      messages.push({
        role: "assistant",
        content: content.length > 0 ? content : null,
        toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
      });
      continue;
    }

    if (message.role === "tool") {
      const parts = Array.isArray(message.content) ? message.content : [];
      for (const part of parts) {
        messages.push({
          role: "tool",
          toolCallId: part.toolCallId ?? "tool-call",
          name: part.toolName ?? "unknown",
          content: toolResultContent(part),
        });
      }
    }
  }

  return messages;
}

function toProviderTools(tools: FunctionTool[] | undefined): ProviderToolDefinition[] | undefined {
  if (!tools || tools.length === 0) {
    return undefined;
  }

  const mapped = tools
    .filter((tool) => tool.type === "function" || tool.name)
    .map((tool) => ({
      name: tool.name ?? "unknown",
      description: tool.description ?? "",
      parameters: toToolParameters(tool.inputSchema),
    }));

  return mapped.length > 0 ? mapped : undefined;
}

function toUsage(usage: TokenUsage | undefined) {
  return {
    inputTokens: usage?.promptTokens,
    outputTokens: usage?.completionTokens,
    totalTokens: usage?.totalTokens,
  };
}

function toGenerateContent(response: ProviderCompletionResponse) {
  const content: Array<
    | { type: "text"; text: string }
    | { type: "tool-call"; toolCallId: string; toolName: string; input: string }
  > = [];

  if (response.message.content) {
    content.push({ type: "text", text: response.message.content });
  }

  for (const call of response.message.toolCalls) {
    content.push({
      type: "tool-call",
      toolCallId: call.id,
      toolName: call.name,
      input: call.arguments,
    });
  }

  return content;
}

function toStreamParts(response: ProviderCompletionResponse) {
  const parts: Array<Record<string, unknown>> = [
    { type: "stream-start", warnings: [] },
  ];
  const content = toGenerateContent(response);

  for (const item of content) {
    if (item.type === "text") {
      parts.push({ type: "text-start", id: "text-1" });
      parts.push({ type: "text-delta", id: "text-1", delta: item.text });
      parts.push({ type: "text-end", id: "text-1" });
      continue;
    }

    parts.push({
      type: "tool-call",
      toolCallId: item.toolCallId,
      toolName: item.toolName,
      input: item.input,
    });
  }

  parts.push({
    type: "finish",
    finishReason: response.message.toolCalls.length > 0 ? "tool-calls" : "stop",
    usage: toUsage(response.usage),
  });

  return parts;
}

function assertAuthorizedToolCalls(
  response: ProviderCompletionResponse,
  tools: ProviderToolDefinition[] | undefined,
): void {
  const allowed = new Set((tools ?? []).map((tool) => tool.name));
  for (const call of response.message.toolCalls) {
    if (!allowed.has(call.name)) {
      throw new AgentRuntimeError(
        "unknown_tool",
        `Agent is not authorized to call tool ${call.name}.`,
      );
    }
  }
}

function toToolParameters(inputSchema: unknown): Record<string, unknown> {
  if (inputSchema && typeof inputSchema === "object") {
    return inputSchema as Record<string, unknown>;
  }
  return { type: "object", properties: {} };
}

/**
 * Bridge a SwingX ModelProvider (ScriptedProvider in tests, XaiProvider in
 * production) into Mastra's LanguageModelV2.
 */
export function createScriptedMastraModel(
  provider: ModelProvider,
  modelId: string = DEFAULT_XAI_MODEL,
): MastraModelConfig {
  const generate = async (options: ModelCallOptions) => {
    const request: ProviderCompletionRequest = {
      model: modelId,
      messages: toProviderMessages(options.prompt),
      tools: toProviderTools(options.tools),
      temperature: options.temperature,
      maxOutputTokens: options.maxOutputTokens,
      signal: options.abortSignal,
    };
    const response = await provider.complete(request);
    assertAuthorizedToolCalls(response, request.tools);
    return {
      content: toGenerateContent(response),
      finishReason: response.message.toolCalls.length > 0 ? "tool-calls" : "stop",
      usage: toUsage(response.usage),
      warnings: [] as unknown[],
      response: {
        id: response.id,
        modelId: response.model,
      },
    };
  };

  return {
    specificationVersion: "v2" as const,
    provider: provider.id,
    modelId,
    supportedUrls: {},
    doGenerate: generate,
    async doStream(options: ModelCallOptions) {
      const request: ProviderCompletionRequest = {
        model: modelId,
        messages: toProviderMessages(options.prompt),
        tools: toProviderTools(options.tools),
        temperature: options.temperature,
        maxOutputTokens: options.maxOutputTokens,
        signal: options.abortSignal,
      };
      const response = await provider.complete(request);
      assertAuthorizedToolCalls(response, request.tools);
      const parts = toStreamParts(response);
      return {
        stream: new ReadableStream({
          start(controller) {
            for (const part of parts) {
              controller.enqueue(part);
            }
            controller.close();
          },
        }),
      };
    },
  } as MastraModelConfig;
}
