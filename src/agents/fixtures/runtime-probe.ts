import { z } from "zod";
import { createTool } from "@/lib/tools/registry";
import { DEFAULT_XAI_MODEL } from "../providers/config";
import { defineAgent } from "../registry";

export const echoTool = createTool({
  name: "echo",
  description: "Echo a string back. Used only to exercise the runtime tool loop.",
  inputSchema: z.object({
    text: z.string().min(1),
  }),
  async execute({ text }) {
    return { echoed: text };
  },
});

export const addNumbersTool = createTool({
  name: "add_numbers",
  description: "Add two numbers. Used only to exercise sequential tool calls.",
  inputSchema: z.object({
    a: z.number(),
    b: z.number(),
  }),
  async execute({ a, b }) {
    return { sum: a + b };
  },
});

export const failingTool = createTool({
  name: "fail_now",
  description: "Always fail. Used only to exercise tool error handling.",
  inputSchema: z.object({
    reason: z.string().optional(),
  }),
  async execute({ reason }) {
    throw new Error(reason ?? "The fixture tool failed.");
  },
});

export const runtimeProbeAgent = defineAgent({
  id: "runtime-probe",
  name: "Runtime Probe",
  description:
    "Example fixture agent that demonstrates runtime mechanics. Not an organizational agent.",
  instructions:
    "You are a runtime probe. Use tools only when they are needed to answer the user. Do not claim to represent SwingX Rowing Club.",
  model: {
    provider: "xai",
    model: DEFAULT_XAI_MODEL,
    temperature: 0,
  },
  tools: ["echo", "add_numbers", "fail_now"],
  execution: {
    maxIterations: 6,
    timeoutMs: 30_000,
  },
});
