import { AgentRuntimeError } from "../errors";
import type {
  ModelProvider,
  ProviderCompletionRequest,
  ProviderCompletionResponse,
  ProviderToolCall,
} from "../providers/types";
import type { TokenUsage } from "../types";

type ScriptedResponse =
  | ProviderCompletionResponse
  | ((
      request: ProviderCompletionRequest,
    ) => ProviderCompletionResponse | Promise<ProviderCompletionResponse>);

export class ScriptedProvider implements ModelProvider {
  readonly id = "scripted";
  readonly requests: ProviderCompletionRequest[] = [];
  private cursor = 0;

  constructor(private readonly responses: ScriptedResponse[]) {}

  async complete(
    request: ProviderCompletionRequest,
  ): Promise<ProviderCompletionResponse> {
    this.requests.push(request);
    const next = this.responses[this.cursor];
    this.cursor += 1;

    if (!next) {
      throw new AgentRuntimeError(
        "invalid_model_response",
        "Scripted provider has no more responses.",
      );
    }

    return typeof next === "function" ? await next(request) : next;
  }
}

export function textResponse(
  content: string,
  extras?: { usage?: TokenUsage; model?: string; id?: string },
): ProviderCompletionResponse {
  return {
    id: extras?.id ?? "resp-text",
    model: extras?.model ?? "grok-4.7",
    finishReason: "stop",
    message: { role: "assistant", content, toolCalls: [] },
    usage: extras?.usage,
  };
}

export function toolResponse(
  calls: Array<{ id: string; name: string; arguments: unknown }>,
  extras?: { content?: string | null; usage?: TokenUsage; id?: string },
): ProviderCompletionResponse {
  const toolCalls: ProviderToolCall[] = calls.map((call) => ({
    id: call.id,
    name: call.name,
    arguments:
      typeof call.arguments === "string"
        ? call.arguments
        : JSON.stringify(call.arguments),
  }));

  return {
    id: extras?.id ?? "resp-tools",
    model: "grok-4.7",
    finishReason: "tool_calls",
    message: {
      role: "assistant",
      content: extras?.content ?? null,
      toolCalls,
    },
    usage: extras?.usage,
  };
}
