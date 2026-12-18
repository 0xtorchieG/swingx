import { z } from "zod";
import { AgentRuntimeError } from "./errors";
import {
  DEFAULT_EXECUTION_TIMEOUT_MS,
  DEFAULT_MAX_ITERATIONS,
  type AgentDefinition,
  type AgentDefinitionInput,
} from "./types";

const agentDefinitionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().min(1),
  instructions: z.string().min(1),
  model: z.object({
    provider: z.string().min(1),
    model: z.string().min(1),
    temperature: z.number().min(0).max(2).optional(),
    maxOutputTokens: z.number().int().positive().optional(),
  }),
  tools: z.array(z.string()),
  execution: z.object({
    maxIterations: z.number().int().positive().max(32),
    timeoutMs: z.number().int().positive(),
  }),
});

export function defineAgent(input: AgentDefinitionInput): AgentDefinition {
  const definition: AgentDefinition = {
    id: input.id,
    name: input.name,
    description: input.description,
    instructions: input.instructions,
    model: input.model,
    tools: input.tools ?? [],
    execution: {
      maxIterations: input.execution?.maxIterations ?? DEFAULT_MAX_ITERATIONS,
      timeoutMs: input.execution?.timeoutMs ?? DEFAULT_EXECUTION_TIMEOUT_MS,
    },
    outputSchema: input.outputSchema,
  };

  const parsed = agentDefinitionSchema.safeParse(definition);
  if (!parsed.success) {
    throw new AgentRuntimeError(
      "invalid_input",
      parsed.error.issues.map((issue) => issue.message).join(" "),
    );
  }

  return definition;
}

export class AgentRegistry {
  private readonly agents = new Map<string, AgentDefinition>();

  register(definition: AgentDefinition): this {
    if (this.agents.has(definition.id)) {
      throw new AgentRuntimeError(
        "invalid_input",
        `Agent already registered: ${definition.id}`,
      );
    }

    this.agents.set(definition.id, defineAgent(definition));
    return this;
  }

  get(id: string): AgentDefinition | undefined {
    return this.agents.get(id);
  }

  list(): AgentDefinition[] {
    return [...this.agents.values()];
  }

  require(id: string): AgentDefinition {
    const definition = this.agents.get(id);
    if (!definition) {
      throw new AgentRuntimeError("unknown_agent", `Unknown agent: ${id}`);
    }
    return definition;
  }
}
