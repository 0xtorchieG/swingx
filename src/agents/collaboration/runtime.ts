import { getOrganizationalAgentByDefinitionId, listOrganizationalAgents } from "@/services/agents";
import { getOrganizationContext } from "@/services/context";
import type { OrganizationalAgentDefinitionId } from "../organizational/catalog";
import { ORGANIZATIONAL_AGENT_DEFINITION_IDS } from "../organizational/catalog";
import { createOrganizationalRuntime } from "../organizational/runtime";
import type { AgentRuntime } from "../runtime";
import { createDatabaseCollaborationRepository } from "./database-repository";
import {
  createCollaborationOrchestrator,
  type CollaborationAgentDirectory,
  type CollaborationOrchestrator,
} from "./orchestrator";
import type { CollaborationRepository } from "./repository";

export interface OrganizationalCollaborationOptions {
  runtime?: AgentRuntime;
  repository?: CollaborationRepository;
  directory?: CollaborationAgentDirectory;
}

export async function loadCollaborationDirectory(): Promise<CollaborationAgentDirectory> {
  const [organization, agents] = await Promise.all([
    getOrganizationContext(),
    listOrganizationalAgents(),
  ]);
  const directory: CollaborationAgentDirectory = {
    organizationId: organization.organizationId,
    agents: {} as CollaborationAgentDirectory["agents"],
  };

  for (const definitionId of ORGANIZATIONAL_AGENT_DEFINITION_IDS) {
    const match = agents.find((agent) => agent.definitionId === definitionId);
    if (match) {
      directory.agents[definitionId] = match.agentId;
    } else {
      const loaded = await getOrganizationalAgentByDefinitionId(definitionId);
      directory.agents[definitionId] = loaded.agentId;
    }
  }

  return directory;
}

export async function createOrganizationalCollaborationOrchestrator(
  options: OrganizationalCollaborationOptions = {},
): Promise<CollaborationOrchestrator> {
  const directory = options.directory ?? (await loadCollaborationDirectory());

  return createCollaborationOrchestrator({
    runtime: options.runtime ?? createOrganizationalRuntime(),
    repository: options.repository ?? createDatabaseCollaborationRepository(),
    directory,
  });
}

export function assertAllAgentsPresent(
  directory: CollaborationAgentDirectory,
): void {
  for (const definitionId of ORGANIZATIONAL_AGENT_DEFINITION_IDS) {
    if (!directory.agents[definitionId as OrganizationalAgentDefinitionId]) {
      throw new Error(`Missing seeded agent for ${definitionId}.`);
    }
  }
}
