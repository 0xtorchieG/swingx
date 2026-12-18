import { describe, expect, it } from "vitest";
import { ToolRegistry } from "@/lib/tools/registry";
import { silentLogger } from "../logger";
import { MemoryExecutionPersistence } from "../persistence/memory";
import { DEFAULT_XAI_MODEL } from "../providers/config";
import { AgentRegistry, defineAgent } from "../registry";
import { createAgentRuntime } from "../runtime";

const enabled =
  process.env.RUN_XAI_SMOKE === "1" && Boolean(process.env.XAI_API_KEY);

describe.skipIf(!enabled)("optional xAI live smoke", () => {
  it("completes a no-tool prompt against grok-4.7", async () => {
    const runtime = createAgentRuntime({
      agents: new AgentRegistry().register(
        defineAgent({
          id: "smoke-probe",
          name: "Smoke Probe",
          description: "Optional live check. Not an organizational agent.",
          instructions: "Reply with the single word pong.",
          model: { provider: "xai", model: DEFAULT_XAI_MODEL, temperature: 0 },
          tools: [],
          execution: { maxIterations: 1, timeoutMs: 30_000 },
        }),
      ),
      tools: new ToolRegistry(),
      persistence: new MemoryExecutionPersistence(),
      logger: silentLogger,
    });

    const result = await runtime.executeAgent({
      agentId: "smoke-probe",
      input: "ping",
    });

    expect(result.status).toBe("completed");
    expect(result.response?.toLowerCase()).toContain("pong");
    expect(result.provider).toBe("xai");
  });
});
