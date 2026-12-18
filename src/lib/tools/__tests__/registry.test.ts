import { describe, expect, it } from "vitest";
import { z } from "zod";
import { executeTool } from "../execute";
import { createTool, ToolRegistry } from "../registry";
import { zodToToolParameters } from "../json-schema";

const echo = createTool({
  name: "echo",
  description: "Echo",
  inputSchema: z.object({ text: z.string() }),
  async execute({ text }) {
    return { echoed: text };
  },
});

describe("tool registry", () => {
  it("registers, looks up, and lists tools", () => {
    const registry = new ToolRegistry().register(echo);

    expect(registry.has("echo")).toBe(true);
    expect(registry.require("echo").description).toBe("Echo");
    expect(registry.list().map((tool) => tool.name)).toEqual(["echo"]);
  });

  it("rejects unknown and duplicate tools", () => {
    const registry = new ToolRegistry().register(echo);

    expect(() => registry.require("missing")).toThrow(/Unknown tool/);
    expect(() => registry.register(echo)).toThrow(/already registered/);
  });

  it("executes a valid tool call independently", async () => {
    const outcome = await executeTool(
      echo,
      { text: "hello" },
      { executionId: "exec", agentId: "runtime-probe" },
    );

    expect(outcome).toEqual({ ok: true, data: { echoed: "hello" } });
  });

  it("validates tool arguments before execution", async () => {
    const outcome = await executeTool(
      echo,
      { text: 12 },
      { executionId: "exec", agentId: "runtime-probe" },
    );

    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.error.code).toBe("malformed_tool_arguments");
    }
  });

  it("emits an object JSON schema for tool parameters", () => {
    const schema = zodToToolParameters(echo.inputSchema);
    expect(schema.type).toBe("object");
    expect(schema).not.toHaveProperty("$schema");
  });
});
