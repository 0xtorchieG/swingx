import { describe, expect, it } from "vitest";
import { AgentRuntimeError } from "../errors";
import {
  buildXaiRequest,
  mapXaiError,
  parseXaiResponse,
  XaiProvider,
  type XaiResponsesClient,
} from "../providers/xai";
import type { ProviderCompletionRequest } from "../providers/types";
import { DEFAULT_XAI_MODEL } from "../providers/config";

const sampleRequest: ProviderCompletionRequest = {
  model: DEFAULT_XAI_MODEL,
  messages: [
    { role: "system", content: "You are a probe." },
    { role: "user", content: "Echo hello." },
    {
      role: "assistant",
      content: null,
      toolCalls: [
        {
          id: "call_1",
          name: "echo",
          arguments: JSON.stringify({ text: "hello" }),
        },
      ],
    },
    {
      role: "tool",
      toolCallId: "call_1",
      name: "echo",
      content: JSON.stringify({ echoed: "hello" }),
    },
  ],
  tools: [
    {
      name: "echo",
      description: "Echo a string",
      parameters: {
        type: "object",
        properties: { text: { type: "string" } },
        required: ["text"],
      },
    },
  ],
  temperature: 0,
};

describe("xAI adapter mapping", () => {
  it("builds a Responses API request with instructions and function tools", () => {
    const body = buildXaiRequest(sampleRequest);

    expect(body.model).toBe("grok-4.7");
    expect(body.instructions).toBe("You are a probe.");
    expect(body.input[0]).toEqual({ role: "user", content: "Echo hello." });
    expect(body.input[1]).toMatchObject({
      type: "function_call",
      call_id: "call_1",
      name: "echo",
    });
    expect(body.input[2]).toMatchObject({
      type: "function_call_output",
      call_id: "call_1",
    });
    expect(body.tools).toEqual([
      {
        type: "function",
        name: "echo",
        description: "Echo a string",
        parameters: sampleRequest.tools?.[0].parameters,
        strict: false,
      },
    ]);
    expect(body.temperature).toBe(0);
    expect(body.parallel_tool_calls).toBe(true);
  });

  it("parses text output and token usage", () => {
    const parsed = parseXaiResponse(
      {
        id: "resp_1",
        model: "grok-4.7",
        output_text: "Hello from Grok.",
        output: [
          {
            type: "message",
            role: "assistant",
            content: [{ type: "output_text", text: "Hello from Grok." }],
          },
        ],
        usage: {
          input_tokens: 11,
          output_tokens: 7,
          total_tokens: 18,
        },
      },
      "fallback",
    );

    expect(parsed.message.content).toBe("Hello from Grok.");
    expect(parsed.finishReason).toBe("stop");
    expect(parsed.usage).toEqual({
      promptTokens: 11,
      completionTokens: 7,
      totalTokens: 18,
    });
  });

  it("parses multiple function calls in one response", () => {
    const parsed = parseXaiResponse(
      {
        id: "resp_2",
        model: "grok-4.7",
        output: [
          {
            type: "function_call",
            call_id: "call_a",
            name: "echo",
            arguments: JSON.stringify({ text: "a" }),
          },
          {
            type: "function_call",
            call_id: "call_b",
            name: "add_numbers",
            arguments: JSON.stringify({ a: 1, b: 2 }),
          },
        ],
      },
      "grok-4.7",
    );

    expect(parsed.finishReason).toBe("tool_calls");
    expect(parsed.message.toolCalls).toHaveLength(2);
    expect(parsed.message.toolCalls[1]?.name).toBe("add_numbers");
  });

  it("rejects a response with neither text nor tool calls", () => {
    expect(() => parseXaiResponse({ id: "empty", output: [] }, "grok-4.7")).toThrow(
      AgentRuntimeError,
    );
  });

  it("maps rate limit, timeout, and credential errors", () => {
    expect(mapXaiError({ status: 429, message: "rate limit" }).code).toBe(
      "provider_rate_limit",
    );
    expect(
      mapXaiError({ name: "APIConnectionTimeoutError", message: "timeout" }).code,
    ).toBe("provider_timeout");
    expect(mapXaiError({ status: 401, message: "unauthorized" }).code).toBe(
      "invalid_provider_config",
    );
    expect(mapXaiError(new Error("boom")).code).toBe("provider_api_error");
  });

  it("sends the mapped request through the Responses client", async () => {
    const captured: unknown[] = [];
    const client: XaiResponsesClient = {
      responses: {
        async create(body) {
          captured.push(body);
          return {
            id: "resp_live_shape",
            model: body.model,
            output_text: "ok",
            usage: { input_tokens: 2, output_tokens: 1, total_tokens: 3 },
          };
        },
      },
    };

    const provider = new XaiProvider(client, {
      apiKey: "test-key",
      baseUrl: "https://api.grok.com/v1",
      model: "grok-4.7",
      timeoutMs: 5_000,
    });

    const response = await provider.complete({
      model: "grok-4.7",
      messages: [{ role: "user", content: "ping" }],
    });

    expect(response.message.content).toBe("ok");
    expect(response.usage?.totalTokens).toBe(3);
    expect(captured[0]).toMatchObject({
      model: "grok-4.7",
      input: [{ role: "user", content: "ping" }],
    });
  });
});
