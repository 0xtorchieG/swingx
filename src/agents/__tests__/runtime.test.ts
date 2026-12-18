import { describe, expect, it } from "vitest";
import { ToolRegistry } from "@/lib/tools/registry";
import { FakeClock } from "../clock";
import { AgentRuntimeError } from "../errors";
import {
  addNumbersTool,
  echoTool,
  failingTool,
  runtimeProbeAgent,
} from "../fixtures/runtime-probe";
import { silentLogger } from "../logger";
import { MemoryExecutionPersistence } from "../persistence/memory";
import type { ExecutionPersistence } from "../persistence/types";
import { AgentRegistry, defineAgent } from "../registry";
import { createAgentRuntime } from "../runtime";
import {
  ScriptedProvider,
  textResponse,
  toolResponse,
} from "../test-support/scripted-provider";
import { DEFAULT_XAI_MODEL } from "../providers/config";

const usage = {
  promptTokens: 10,
  completionTokens: 5,
  totalTokens: 15,
};

function createProbeRuntime(
  provider: ScriptedProvider,
  extras?: {
    persistence?: ExecutionPersistence;
    clock?: FakeClock;
    maxIterations?: number;
    timeoutMs?: number;
  },
) {
  const definition =
    extras?.maxIterations || extras?.timeoutMs
      ? defineAgent({
          ...runtimeProbeAgent,
          execution: {
            maxIterations: extras.maxIterations ?? runtimeProbeAgent.execution.maxIterations,
            timeoutMs: extras.timeoutMs ?? runtimeProbeAgent.execution.timeoutMs,
          },
        })
      : runtimeProbeAgent;

  const agents = new AgentRegistry().register(definition);
  const tools = new ToolRegistry()
    .register(echoTool)
    .register(addNumbersTool)
    .register(failingTool);
  const persistence = extras?.persistence ?? new MemoryExecutionPersistence();

  return {
    runtime: createAgentRuntime({
      agents,
      tools,
      persistence,
      provider,
      logger: silentLogger,
      clock: extras?.clock,
    }),
    persistence,
    provider,
  };
}

describe("agent runtime execution", () => {
  it("completes a simple execution without tools", async () => {
    const { runtime, persistence } = createProbeRuntime(
      new ScriptedProvider([
        textResponse("Ready.", { usage, id: "resp-simple" }),
      ]),
    );

    const result = await runtime.executeAgent({
      agentId: "runtime-probe",
      input: "Ping.",
    });

    expect(result.status).toBe("completed");
    expect(result.response).toBe("Ready.");
    expect(result.output).toBe("Ready.");
    expect(result.toolCalls).toEqual([]);
    expect(result.provider).toBe("scripted");
    expect(result.model).toBe(DEFAULT_XAI_MODEL);
    expect(result.usage).toEqual(usage);
    expect(result.iterations).toBe(1);
    expect(result.executionId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    expect(result.startedAt).toBeTruthy();
    expect(result.completedAt).toBeTruthy();
    expect(result.error).toBeNull();

    const stored = await persistence.get(result.executionId);
    expect(stored?.status).toBe("completed");
  });

  it("executes a successful tool call then returns a final response", async () => {
    const { runtime, provider } = createProbeRuntime(
      new ScriptedProvider([
        toolResponse([{ id: "call_echo", name: "echo", arguments: { text: "crew" } }]),
        textResponse("Echoed crew."),
      ]),
    );

    const result = await runtime.executeAgent({
      agentId: "runtime-probe",
      input: "Please echo crew.",
    });

    expect(result.status).toBe("completed");
    expect(result.toolCalls).toHaveLength(1);
    expect(result.toolCalls[0]).toMatchObject({
      name: "echo",
      status: "succeeded",
      result: { echoed: "crew" },
    });
    expect(result.response).toBe("Echoed crew.");
    expect(result.iterations).toBe(2);
    expect(provider.requests[0]?.tools?.some((tool) => tool.name === "echo")).toBe(
      true,
    );
  });

  it("executes multiple sequential tool calls across iterations", async () => {
    const { runtime } = createProbeRuntime(
      new ScriptedProvider([
        toolResponse([{ id: "call_1", name: "echo", arguments: { text: "one" } }]),
        toolResponse([
          { id: "call_2", name: "add_numbers", arguments: { a: 2, b: 3 } },
        ]),
        textResponse("Done sequentially."),
      ]),
    );

    const result = await runtime.executeAgent({
      agentId: "runtime-probe",
      input: "Use both tools in sequence.",
    });

    expect(result.status).toBe("completed");
    expect(result.toolCalls.map((call) => call.name)).toEqual([
      "echo",
      "add_numbers",
    ]);
    expect(result.toolCalls[1]?.result).toEqual({ sum: 5 });
    expect(result.iterations).toBe(3);
  });

  it("executes multiple tool calls from a single model response sequentially", async () => {
    const { runtime } = createProbeRuntime(
      new ScriptedProvider([
        toolResponse([
          { id: "call_a", name: "echo", arguments: { text: "port" } },
          { id: "call_b", name: "add_numbers", arguments: { a: 10, b: 5 } },
        ]),
        textResponse("Both tools finished."),
      ]),
    );

    const result = await runtime.executeAgent({
      agentId: "runtime-probe",
      input: "Call both tools together.",
    });

    expect(result.status).toBe("completed");
    expect(result.toolCalls).toHaveLength(2);
    expect(result.toolCalls[0]?.result).toEqual({ echoed: "port" });
    expect(result.toolCalls[1]?.result).toEqual({ sum: 15 });
    expect(result.iterations).toBe(2);
  });

  it("returns invalid tool arguments to the model without crashing", async () => {
    const { runtime } = createProbeRuntime(
      new ScriptedProvider([
        toolResponse([
          { id: "call_bad", name: "echo", arguments: { text: 99 } },
        ]),
        textResponse("I need a string."),
      ]),
    );

    const result = await runtime.executeAgent({
      agentId: "runtime-probe",
      input: "Echo a number.",
    });

    expect(result.status).toBe("completed");
    expect(result.toolCalls[0]?.status).toBe("failed");
    expect(result.toolCalls[0]?.error?.code).toBe("malformed_tool_arguments");
    expect(result.response).toBe("I need a string.");
  });

  it("rejects an unknown tool and fails the execution", async () => {
    const { runtime } = createProbeRuntime(
      new ScriptedProvider([
        toolResponse([
          { id: "call_x", name: "drop_table", arguments: { name: "people" } },
        ]),
      ]),
    );

    const result = await runtime.executeAgent({
      agentId: "runtime-probe",
      input: "Call a tool that does not exist.",
    });

    expect(result.status).toBe("failed");
    expect(result.error?.code).toBe("unknown_tool");
    expect(result.toolCalls).toEqual([]);
  });

  it("records a tool execution failure and continues the loop", async () => {
    const { runtime } = createProbeRuntime(
      new ScriptedProvider([
        toolResponse([
          { id: "call_fail", name: "fail_now", arguments: { reason: "boom" } },
        ]),
        textResponse("The tool failed, as expected."),
      ]),
    );

    const result = await runtime.executeAgent({
      agentId: "runtime-probe",
      input: "Trigger the failing tool.",
    });

    expect(result.status).toBe("completed");
    expect(result.toolCalls[0]?.status).toBe("failed");
    expect(result.toolCalls[0]?.error?.code).toBe("tool_execution_failure");
    expect(result.response).toBe("The tool failed, as expected.");
  });

  it("fails the execution when the provider errors", async () => {
    const { runtime } = createProbeRuntime(
      new ScriptedProvider([
        () => {
          throw new AgentRuntimeError(
            "provider_api_error",
            "The xAI API request failed.",
          );
        },
      ]),
    );

    const result = await runtime.executeAgent({
      agentId: "runtime-probe",
      input: "This should fail.",
    });

    expect(result.status).toBe("failed");
    expect(result.error?.code).toBe("provider_api_error");
    expect(result.response).toBeNull();
  });

  it("stops when the maximum iteration limit is reached", async () => {
    const { runtime } = createProbeRuntime(
      new ScriptedProvider([
        toolResponse([{ id: "c1", name: "echo", arguments: { text: "1" } }]),
        toolResponse([{ id: "c2", name: "echo", arguments: { text: "2" } }]),
        toolResponse([{ id: "c3", name: "echo", arguments: { text: "3" } }]),
      ]),
      { maxIterations: 2 },
    );

    const result = await runtime.executeAgent({
      agentId: "runtime-probe",
      input: "Loop forever.",
    });

    expect(result.status).toBe("failed");
    expect(result.error?.code).toBe("max_iterations_reached");
    expect(result.toolCalls).toHaveLength(2);
  });

  it("stops when the maximum execution duration is reached", async () => {
    const clock = new FakeClock(0);
    const { runtime } = createProbeRuntime(
      new ScriptedProvider([
        async () => {
          clock.advance(5_000);
          return textResponse("too late");
        },
      ]),
      { clock, timeoutMs: 1_000 },
    );

    const result = await runtime.executeAgent({
      agentId: "runtime-probe",
      input: "Take too long.",
    });

    expect(result.status).toBe("failed");
    expect(result.error?.code).toBe("max_duration_reached");
  });

  it("transitions persistence through pending, running, then completed", async () => {
    const statuses: string[] = [];
    const inner = new MemoryExecutionPersistence();
    const persistence: ExecutionPersistence = {
      async create(record) {
        statuses.push(record.status);
        await inner.create(record);
      },
      async update(id, patch) {
        if (patch.status) {
          statuses.push(patch.status);
        }
        await inner.update(id, patch);
      },
      get(id) {
        return inner.get(id);
      },
    };

    const { runtime } = createProbeRuntime(
      new ScriptedProvider([textResponse("ok")]),
      { persistence },
    );

    const result = await runtime.executeAgent({
      agentId: "runtime-probe",
      input: "Track lifecycle.",
    });

    expect(result.status).toBe("completed");
    expect(statuses).toEqual(["pending", "running", "completed"]);
  });

  it("accumulates token usage across iterations", async () => {
    const { runtime } = createProbeRuntime(
      new ScriptedProvider([
        toolResponse([{ id: "c1", name: "echo", arguments: { text: "x" } }], {
          usage: { promptTokens: 3, completionTokens: 1, totalTokens: 4 },
        }),
        textResponse("done", {
          usage: { promptTokens: 5, completionTokens: 2, totalTokens: 7 },
        }),
      ]),
    );

    const result = await runtime.executeAgent({
      agentId: "runtime-probe",
      input: "Count tokens.",
    });

    expect(result.usage).toEqual({
      promptTokens: 8,
      completionTokens: 3,
      totalTokens: 11,
    });
  });

  it("returns a typed execution result with model metadata", async () => {
    const { runtime } = createProbeRuntime(
      new ScriptedProvider([textResponse("structure check")]),
    );

    const result = await runtime.executeAgent({
      agentId: "runtime-probe",
      input: { message: "Check the result shape." },
    });

    expect(result).toEqual(
      expect.objectContaining({
        agentId: "runtime-probe",
        status: "completed",
        response: "structure check",
        provider: "scripted",
        model: "grok-4.7",
        error: null,
      }),
    );
    expect(Array.isArray(result.toolCalls)).toBe(true);
  });

  it("surfaces persistence failures without swallowing them", async () => {
    const persistence: ExecutionPersistence = {
      async create() {
        throw new Error("disk full");
      },
      async update() {
        throw new Error("should not update");
      },
      async get() {
        return null;
      },
    };

    const { runtime } = createProbeRuntime(
      new ScriptedProvider([textResponse("unused")]),
      { persistence },
    );

    await expect(
      runtime.executeAgent({ agentId: "runtime-probe", input: "persist" }),
    ).rejects.toMatchObject({ code: "persistence_failure" });
  });

  it("cancels execution when the abort signal is already aborted", async () => {
    const { runtime } = createProbeRuntime(
      new ScriptedProvider([textResponse("should not run")]),
    );
    const controller = new AbortController();
    controller.abort();

    const result = await runtime.executeAgent({
      agentId: "runtime-probe",
      input: "Cancel me.",
      signal: controller.signal,
    });

    expect(result.status).toBe("cancelled");
    expect(result.error?.code).toBe("cancelled");
  });

  it("redacts secrets from structured logs", async () => {
    const lines: string[] = [];
    const { createConsoleAgentLogger, redactSecrets } = await import("../logger");
    const logger = createConsoleAgentLogger((line) => lines.push(line));

    logger.log({
      level: "info",
      event: "execution.start",
      details: { apiKey: "secret-value", nested: { XAI_API_KEY: "abc" } },
    });

    expect(lines[0]).not.toContain("secret-value");
    expect(lines[0]).toContain("[redacted]");
    expect(redactSecrets({ password: "p", ok: true })).toEqual({
      password: "[redacted]",
      ok: true,
    });
  });
});

describe("unsupported provider resolution", () => {
  it("fails when no provider is injected for a non-xAI definition", async () => {
    const agents = new AgentRegistry().register(
      defineAgent({
        id: "other",
        name: "Other",
        description: "Not xAI",
        instructions: "Test",
        model: { provider: "unsupported", model: "demo" },
      }),
    );

    const runtime = createAgentRuntime({
      agents,
      tools: new ToolRegistry(),
      persistence: new MemoryExecutionPersistence(),
      logger: silentLogger,
    });

    const result = await runtime.executeAgent({
      agentId: "other",
      input: "hello",
    });

    expect(result.status).toBe("failed");
    expect(result.error?.code).toBe("invalid_provider_config");
  });
});
