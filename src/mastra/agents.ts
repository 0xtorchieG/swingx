import { Agent } from "@mastra/core/agent";
import type { MastraModelConfig } from "@mastra/core/llm";
import type { ToolRegistry } from "@/lib/tools/registry";
import type { AgentDefinition } from "@/agents/types";
import { SWINGX_ORGANIZATIONAL_CONTEXT_KEY } from "./context";
import { resolveSwingxMastraModel } from "./model";
import { toMastraToolMap } from "./tools";

const SHARED_RUNTIME_BOUNDARY =
  "\n\nUse only registered tools. Do not invent organizational facts. If required information is missing, say so.";

export function createMastraAgent(
  definition: AgentDefinition,
  tools: ToolRegistry,
  injectedModel?: MastraModelConfig,
): Agent {
  return new Agent({
    id: definition.id,
    name: definition.name,
    description: definition.description,
    instructions: ({ requestContext }) => {
      let instructions = definition.instructions + SHARED_RUNTIME_BOUNDARY;
      const organizationalContext = requestContext?.get(
        SWINGX_ORGANIZATIONAL_CONTEXT_KEY,
      );
      if (organizationalContext !== undefined) {
        instructions += `\n\nShared organizational context:\n${JSON.stringify(organizationalContext)}`;
      }
      return instructions;
    },
    model: () => resolveSwingxMastraModel(definition, injectedModel),
    tools: toMastraToolMap(tools, definition.tools),
    defaultOptions: {
      maxSteps: definition.execution.maxIterations,
      modelSettings: {
        temperature: definition.model.temperature,
        maxOutputTokens: definition.model.maxOutputTokens,
      },
    },
  });
}

export function createMastraAgents(
  definitions: AgentDefinition[],
  tools: ToolRegistry,
  injectedModel?: MastraModelConfig,
): Record<string, Agent> {
  const agents: Record<string, Agent> = {};
  for (const definition of definitions) {
    agents[definition.id] = createMastraAgent(definition, tools, injectedModel);
  }
  return agents;
}
