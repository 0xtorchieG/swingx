import { AgentRegistry } from "../registry";
import { ORGANIZATIONAL_AGENTS } from "./definitions";

export function createOrganizationalAgentRegistry(): AgentRegistry {
  const registry = new AgentRegistry();

  for (const definition of ORGANIZATIONAL_AGENTS) {
    registry.register(definition);
  }

  return registry;
}
