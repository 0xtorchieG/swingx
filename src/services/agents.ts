import "server-only";

import { z } from "zod";
import {
  catalogEntryFor,
  isOrganizationalAgentDefinitionId,
  type OrganizationalAgentDefinitionId,
} from "@/agents/organizational/catalog";
import type { AgentParticipant } from "@/types/organizational-context";
import type { AgentStatus } from "@/types/organization";
import { getOrganizationContext } from "./context";
import { getServiceClient } from "./db";
import {
  OrganizationalDataError,
  OrganizationalInputError,
  OrganizationalNotFoundError,
} from "./errors";
import { queryList, uuidSchema } from "./rows";

const agentStatusSchema = z.enum(["active", "inactive", "paused"]);

const agentRowSchema = z.object({
  id: uuidSchema,
  name: z.string(),
  description: z.string().nullable(),
  purpose: z.string().nullable(),
  agent_type: z.string(),
  status: agentStatusSchema,
  configuration: z.unknown(),
});

const actorRowSchema = z.object({
  id: uuidSchema,
  agent_id: uuidSchema,
  actor_type: z.literal("agent"),
});

function asConfig(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  return value as Record<string, unknown>;
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === "string");
}

function definitionIdFromRow(
  agentType: string,
  configuration: Record<string, unknown>,
): OrganizationalAgentDefinitionId | null {
  const configured = configuration.definitionId;

  if (typeof configured === "string" && isOrganizationalAgentDefinitionId(configured)) {
    return configured;
  }

  if (isOrganizationalAgentDefinitionId(agentType)) {
    return agentType;
  }

  return null;
}

export async function listOrganizationalAgents(): Promise<AgentParticipant[]> {
  const context = await getOrganizationContext();
  const client = getServiceClient();
  const [agentRows, actorRows] = await Promise.all([
    queryList(
      "Load organizational agents",
      agentRowSchema,
      client
        .from("agents")
        .select("id, name, description, purpose, agent_type, status, configuration")
        .eq("organization_id", context.organizationId)
        .order("name", { ascending: true }),
    ),
    queryList(
      "Load agent actors",
      actorRowSchema,
      client
        .from("actors")
        .select("id, agent_id, actor_type")
        .eq("organization_id", context.organizationId)
        .eq("actor_type", "agent"),
    ),
  ]);
  const actorByAgentId = new Map(
    actorRows
      .filter((actor) => actor.agent_id)
      .map((actor) => [actor.agent_id, actor.id]),
  );

  return agentRows
    .flatMap((row) => {
      const configuration = asConfig(row.configuration);
      const definitionId = definitionIdFromRow(row.agent_type, configuration);
      const actorId = actorByAgentId.get(row.id);
      const catalog = definitionId ? catalogEntryFor(definitionId) : undefined;

      if (!definitionId || !actorId || !catalog) {
        return [];
      }

      const capabilities = stringList(configuration.capabilities);
      const toolCategories = stringList(configuration.toolCategories);

      return [
        {
          agentId: row.id,
          actorId,
          definitionId,
          name: row.name,
          description: row.description ?? catalog.description,
          purpose: row.purpose ?? catalog.purpose,
          agentType: row.agent_type,
          status: row.status as AgentStatus,
          capabilities:
            capabilities.length > 0 ? capabilities : [...catalog.capabilities],
          toolCategories:
            toolCategories.length > 0 ? toolCategories : [...catalog.toolCategories],
          allowedTools: [...catalog.tools],
          suggestedPrompt: catalog.suggestedPrompt,
        } satisfies AgentParticipant,
      ];
    })
    .sort((left, right) => left.name.localeCompare(right.name));
}

export async function getOrganizationalAgent(
  agentId: string,
): Promise<AgentParticipant> {
  if (!uuidSchema.safeParse(agentId).success) {
    throw new OrganizationalInputError("Provide a valid agent id.");
  }

  const match = (await listOrganizationalAgents()).find(
    (agent) => agent.agentId === agentId,
  );

  if (!match) {
    throw new OrganizationalNotFoundError("That agent is not in the demo organization.");
  }

  return match;
}

export async function getOrganizationalAgentByDefinitionId(
  definitionId: string,
): Promise<AgentParticipant> {
  if (!isOrganizationalAgentDefinitionId(definitionId)) {
    throw new OrganizationalInputError("Unknown organizational agent.");
  }

  const match = (await listOrganizationalAgents()).find(
    (agent) => agent.definitionId === definitionId,
  );

  if (!match) {
    throw new OrganizationalNotFoundError(
      "That organizational agent has not been seeded in the demo organization.",
    );
  }

  return match;
}

export async function requireOrganizationalAgentActorCount(): Promise<number> {
  const agents = await listOrganizationalAgents();

  if (agents.length === 0) {
    throw new OrganizationalDataError(
      "No organizational agents are registered in the demo organization.",
    );
  }

  return agents.length;
}
