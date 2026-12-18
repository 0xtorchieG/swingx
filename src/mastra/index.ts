import { Mastra } from "@mastra/core";
import type { MastraModelConfig } from "@mastra/core/llm";
import { InMemoryStore } from "@mastra/core/storage";
import type { ToolRegistry } from "@/lib/tools/registry";
import type { AgentDefinition } from "@/agents/types";
import { INTRODUCTORY_ROWING_DAY_WORKFLOW_ID } from "@/agents/collaboration/workflow";
import { createMastraAgents } from "./agents";
import { introductoryRowingDayWorkflow } from "./workflows/introductory-rowing-day";

export interface CreateSwingxMastraOptions {
  definitions: AgentDefinition[];
  tools: ToolRegistry;
  model?: MastraModelConfig;
  silent?: boolean;
}

export function createSwingxMastra(options: CreateSwingxMastraOptions): Mastra {
  const agents = createMastraAgents(
    options.definitions,
    options.tools,
    options.model,
  );

  const hasOrganizationalAgents =
    "organization-coordinator" in agents &&
    "event-planner" in agents &&
    "communications-agent" in agents;

  return new Mastra({
    agents,
    workflows: hasOrganizationalAgents
      ? { [INTRODUCTORY_ROWING_DAY_WORKFLOW_ID]: introductoryRowingDayWorkflow }
      : {},
    storage: new InMemoryStore(),
    logger: options.silent ? false : undefined,
  });
}

export {
  introductoryRowingDayWorkflow,
} from "./workflows/introductory-rowing-day";
export { toMastraTool, toMastraToolMap } from "./tools";
export { createMastraAgent } from "./agents";
export { resolveSwingxMastraModel } from "./model";
export { createScriptedMastraModel } from "./scripted-model";
export { generateWithMastraAgent, mapMastraError } from "./execute";
export { createSwingxRequestContext } from "./context";
