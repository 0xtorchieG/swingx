import { describe, expect, it } from "vitest";
import { AgentRuntimeError } from "../errors";
import { DEFAULT_XAI_MODEL } from "../providers/config";
import { AgentRegistry, defineAgent } from "../registry";

const sample = defineAgent({
  id: "runtime-probe",
  name: "Runtime Probe",
  description: "Fixture",
  instructions: "Test only.",
  model: { provider: "xai", model: DEFAULT_XAI_MODEL },
  tools: ["echo"],
});

describe("agent definition registry", () => {
  it("registers and looks up an agent definition", () => {
    const registry = new AgentRegistry().register(sample);

    expect(registry.get("runtime-probe")?.name).toBe("Runtime Probe");
    expect(registry.require("runtime-probe").tools).toEqual(["echo"]);
    expect(registry.list()).toHaveLength(1);
  });

  it("fills default execution configuration", () => {
    expect(sample.execution.maxIterations).toBe(8);
    expect(sample.execution.timeoutMs).toBe(60_000);
  });

  it("rejects unknown agents", () => {
    const registry = new AgentRegistry();

    expect(() => registry.require("missing")).toThrow(AgentRuntimeError);
    try {
      registry.require("missing");
    } catch (error) {
      expect(error).toBeInstanceOf(AgentRuntimeError);
      expect((error as AgentRuntimeError).code).toBe("unknown_agent");
    }
  });

  it("rejects duplicate agent ids", () => {
    const registry = new AgentRegistry().register(sample);

    expect(() => registry.register(sample)).toThrow(/already registered/);
  });
});
