import "server-only";

import { z } from "zod";
import { SOCIAL_RELATIONSHIP_TYPES } from "@/types/organization";
import type { SocialRelationshipType } from "@/types/organization";
import type {
  ConnectedActor,
  ConnectionsByType,
  GraphEdge,
  GraphNode,
  GroupBridge,
  MutualConnections,
  SocialGraph,
  SocialGraphSummary,
} from "@/types/organizational-context";
import { personIdsForGroup, personIdsForSkill, requireGroup, requireSkill } from "./catalog";
import { getOrganizationContext } from "./context";
import { getServiceClient, type ServiceClient } from "./db";
import {
  failQuery,
  OrganizationalDataError,
  OrganizationalInputError,
  parseInput,
} from "./errors";
import {
  collectBoundedSubgraph,
  degreeByActor,
  edgesWithin,
  isSymmetricRelationship,
  labelForActor,
  mutualActorIds,
  neighborIds,
  relationshipsForViewer,
  sortGraph,
  spanningEdges,
} from "./graph-model";
import {
  groupBridgeSchema,
  highlyConnectedSchema,
  mutualConnectionsSchema,
  skillFilterSchema,
  subgraphSchema,
  type GroupBridgeInput,
  type HighlyConnectedInput,
  type MutualConnectionsInput,
  type SkillFilterInput,
  type SubgraphInput,
} from "./inputs";
import { getDirectoryEntriesByPersonIds, getMember } from "./member-directory";
import { chunk, queryCount, queryList, readRows, strengthSchema, uuidSchema } from "./rows";

const relationshipSchema = z.object({
  id: uuidSchema,
  source_actor_id: uuidSchema,
  target_actor_id: uuidSchema,
  relationship_type: z.enum(SOCIAL_RELATIONSHIP_TYPES),
  strength: strengthSchema,
  description: z.string().nullable(),
  status: z.enum(["active", "inactive"]),
});

const actorSchema = z.object({
  id: uuidSchema,
  actor_type: z.enum(["human", "agent"]),
  person_id: uuidSchema.nullable(),
  agent_id: uuidSchema.nullable(),
  people: z
    .object({ display_name: z.string() })
    .nullable()
    .optional(),
  agents: z
    .object({ name: z.string() })
    .nullable()
    .optional(),
});

type ActorRow = z.infer<typeof actorSchema>;

function toEdge(row: z.infer<typeof relationshipSchema>): GraphEdge {
  return {
    id: row.id,
    sourceActorId: row.source_actor_id,
    targetActorId: row.target_actor_id,
    relationshipType: row.relationship_type,
    strength: row.strength,
    description: row.description,
    status: row.status,
    symmetric: isSymmetricRelationship(row.relationship_type),
  };
}

function toNode(row: ActorRow): GraphNode {
  return {
    actorId: row.id,
    actorType: row.actor_type,
    label: labelForActor({
      actorType: row.actor_type,
      personLabel: row.people?.display_name ?? null,
      agentLabel: row.agents?.name ?? null,
    }),
    personId: row.person_id,
    agentId: row.agent_id,
  };
}

const actorSelect = `
  id,
  actor_type,
  person_id,
  agent_id,
  people (display_name),
  agents (name)
`;

async function loadActors(
  client: ServiceClient,
  organizationId: string,
  actorIds: readonly string[],
): Promise<GraphNode[]> {
  if (actorIds.length === 0) {
    return [];
  }

  const parts = await Promise.all(
    chunk([...new Set(actorIds)], 100).map(async (ids) => {
      const { data, error } = await client
        .from("actors")
        .select(actorSelect)
        .eq("organization_id", organizationId)
        .in("id", ids);

      if (error) {
        failQuery(error, "Load actors");
      }

      return readRows("Load actors", actorSchema, normalizeActorRows(data)).map(toNode);
    }),
  );

  return parts.flat();
}

function normalizeActorRows(data: unknown): unknown {
  if (!Array.isArray(data)) {
    return data;
  }

  return data.map((row) => {
    if (!row || typeof row !== "object") {
      return row;
    }

    const record = row as Record<string, unknown>;
    return {
      ...record,
      people: firstEmbed(record.people),
      agents: firstEmbed(record.agents),
    };
  });
}

function firstEmbed(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return value ?? null;
}

async function loadEdgesTouching(
  client: ServiceClient,
  organizationId: string,
  actorIds: readonly string[],
): Promise<GraphEdge[]> {
  const unique = [...new Set(actorIds)];

  if (unique.length === 0) {
    return [];
  }

  const parts = await Promise.all(
    chunk(unique, 50).map(async (ids) => {
      const list = ids.join(",");
      const { data, error } = await client
        .from("social_relationships")
        .select(
          "id, source_actor_id, target_actor_id, relationship_type, strength, description, status",
        )
        .eq("organization_id", organizationId)
        .eq("status", "active")
        .or(`source_actor_id.in.(${list}),target_actor_id.in.(${list})`);

      if (error) {
        failQuery(error, "Load social relationships");
      }

      return readRows("Load social relationships", relationshipSchema, data).map(
        toEdge,
      );
    }),
  );
  const byId = new Map<string, GraphEdge>();

  for (const edge of parts.flat()) {
    byId.set(edge.id, edge);
  }

  return [...byId.values()];
}

async function requireActorId(personId: string): Promise<{
  personId: string;
  actorId: string;
  organizationId: string;
  client: ServiceClient;
}> {
  const member = await getMember(personId);

  if (!member.actorId) {
    throw new OrganizationalDataError(
      "This member has no actor in the demo organization.",
    );
  }

  const context = await getOrganizationContext();

  return {
    personId: member.personId,
    actorId: member.actorId,
    organizationId: context.organizationId,
    client: getServiceClient(),
  };
}

function graphFrom(
  nodes: GraphNode[],
  edges: GraphEdge[],
  truncated: boolean,
): SocialGraph {
  return sortGraph({ nodes, edges, truncated });
}

export async function getRelationshipsForPerson(
  personId: string,
): Promise<SocialGraph> {
  const scope = await requireActorId(personId);
  const edges = await loadEdgesTouching(scope.client, scope.organizationId, [
    scope.actorId,
  ]);
  const capped = edges.slice(0, 100);
  const nodeIds = new Set<string>([scope.actorId]);

  for (const edge of capped) {
    nodeIds.add(edge.sourceActorId);
    nodeIds.add(edge.targetActorId);
  }

  const nodes = await loadActors(scope.client, scope.organizationId, [...nodeIds]);

  return graphFrom(nodes, capped, edges.length > capped.length);
}

export async function getImmediateNetwork(personId: string): Promise<SocialGraph> {
  return getSubgraphAroundPerson({ personId, depth: 1, maxNodes: 50 });
}

export async function getConnectionsByRelationshipType(
  personId: string,
): Promise<ConnectionsByType> {
  const graph = await getRelationshipsForPerson(personId);
  const member = await getMember(personId);

  if (!member.actorId) {
    throw new OrganizationalDataError(
      "This member has no actor in the demo organization.",
    );
  }

  const relationships = relationshipsForViewer(member.actorId, graph);
  const grouped = new Map<SocialRelationshipType, typeof relationships>();

  for (const relationship of relationships) {
    const current = grouped.get(relationship.relationshipType) ?? [];
    current.push(relationship);
    grouped.set(relationship.relationshipType, current);
  }

  return {
    actorId: member.actorId,
    personId: member.personId,
    groups: SOCIAL_RELATIONSHIP_TYPES.flatMap((type) => {
      const items = grouped.get(type);

      if (!items || items.length === 0) {
        return [];
      }

      return [{ relationshipType: type, relationships: items }];
    }),
  };
}

export async function findMutualConnections(
  input: MutualConnectionsInput,
): Promise<MutualConnections> {
  const parsed = parseInput(mutualConnectionsSchema, input);
  const [left, right] = await Promise.all([
    requireActorId(parsed.personId),
    requireActorId(parsed.otherPersonId),
  ]);
  const edges = await loadEdgesTouching(left.client, left.organizationId, [
    left.actorId,
    right.actorId,
  ]);
  const mutualIds = mutualActorIds(
    neighborIds(left.actorId, edges),
    neighborIds(right.actorId, edges),
    new Set([left.actorId, right.actorId]),
  );
  const mutual = await loadActors(left.client, left.organizationId, mutualIds);

  return {
    personId: left.personId,
    otherPersonId: right.personId,
    mutual: mutual.sort((a, b) => a.label.localeCompare(b.label)),
  };
}

export async function findPeopleWithExpertise(
  input: SkillFilterInput,
): Promise<SocialGraph> {
  const parsed = parseInput(skillFilterSchema, input);
  const skill = await requireSkill(parsed);

  if (skill.kind !== "expertise") {
    throw new OrganizationalInputError(
      "That skill is an interest. Use findPeopleSharingInterest for interests.",
    );
  }

  const personIds = await personIdsForSkill(skill.id);
  const members = await getDirectoryEntriesByPersonIds(personIds);
  const limited = members.slice(0, 50);
  const actorIds = limited.flatMap((member) =>
    member.actorId ? [member.actorId] : [],
  );
  const context = await getOrganizationContext();
  const client = getServiceClient();
  const edges = edgesWithin(
    await loadEdgesTouching(client, context.organizationId, actorIds),
    new Set(actorIds),
  );
  const nodes: GraphNode[] = limited.flatMap((member) =>
    member.actorId
      ? [
          {
            actorId: member.actorId,
            actorType: "human" as const,
            label: member.displayName,
            personId: member.personId,
            agentId: null,
          },
        ]
      : [],
  );

  return graphFrom(nodes, edges, members.length > limited.length);
}

export async function findConnectionsBetweenGroups(
  input: GroupBridgeInput,
): Promise<GroupBridge> {
  const parsed = parseInput(groupBridgeSchema, input);
  const [left, right] = await Promise.all([
    requireGroup({ groupId: parsed.leftGroupId, groupSlug: parsed.leftGroupSlug }),
    requireGroup({
      groupId: parsed.rightGroupId,
      groupSlug: parsed.rightGroupSlug,
    }),
  ]);

  if (left.id === right.id) {
    throw new OrganizationalInputError("Choose two different groups.");
  }

  const [leftIds, rightIds] = await Promise.all([
    personIdsForGroup(left.id),
    personIdsForGroup(right.id),
  ]);
  const leftSet = new Set(leftIds);
  const rightSet = new Set(rightIds);
  const sharedPersonIds = leftIds.filter((personId) => rightSet.has(personId));
  const members = await getDirectoryEntriesByPersonIds([
    ...new Set([...leftIds, ...rightIds]),
  ]);
  const actorByPerson = new Map(
    members.flatMap((member) =>
      member.actorId ? [[member.personId, member.actorId] as const] : [],
    ),
  );
  const leftActors = new Set(
    leftIds.flatMap((personId) => {
      const actorId = actorByPerson.get(personId);
      return actorId ? [actorId] : [];
    }),
  );
  const rightActors = new Set(
    rightIds.flatMap((personId) => {
      const actorId = actorByPerson.get(personId);
      return actorId ? [actorId] : [];
    }),
  );
  const context = await getOrganizationContext();
  const client = getServiceClient();
  const edges = spanningEdges(
    await loadEdgesTouching(client, context.organizationId, [
      ...leftActors,
      ...rightActors,
    ]),
    leftActors,
    rightActors,
  );
  const nodeActors = new Set<string>();

  for (const personId of sharedPersonIds) {
    const actorId = actorByPerson.get(personId);

    if (actorId) {
      nodeActors.add(actorId);
    }
  }

  for (const edge of edges) {
    nodeActors.add(edge.sourceActorId);
    nodeActors.add(edge.targetActorId);
  }

  const nodes = members.flatMap((member) =>
    member.actorId && nodeActors.has(member.actorId)
      ? [
          {
            actorId: member.actorId,
            actorType: "human" as const,
            label: member.displayName,
            personId: member.personId,
            agentId: null,
          },
        ]
      : [],
  );
  const sharedMembers = members
    .filter((member) => leftSet.has(member.personId) && rightSet.has(member.personId))
    .sort((a, b) => a.displayName.localeCompare(b.displayName));

  return {
    leftGroup: {
      id: left.id,
      name: left.name,
      slug: left.slug,
      description: left.description,
      memberCount: leftIds.length,
    },
    rightGroup: {
      id: right.id,
      name: right.name,
      slug: right.slug,
      description: right.description,
      memberCount: rightIds.length,
    },
    sharedMembers,
    graph: graphFrom(nodes, edges, false),
  };
}

export async function identifyHighlyConnectedMembers(
  input?: HighlyConnectedInput,
): Promise<ConnectedActor[]> {
  const parsed = parseInput(highlyConnectedSchema, input ?? {});
  const limit = parsed.limit ?? 10;
  const context = await getOrganizationContext();
  const client = getServiceClient();
  const endpoints = await queryList(
    "Load relationship endpoints",
    z.object({
      source_actor_id: uuidSchema,
      target_actor_id: uuidSchema,
    }),
    client
      .from("social_relationships")
      .select("source_actor_id, target_actor_id")
      .eq("organization_id", context.organizationId)
      .eq("status", "active"),
  );
  const degrees = [
    ...degreeByActor(
      endpoints.map((endpoint) => ({
        sourceActorId: endpoint.source_actor_id,
        targetActorId: endpoint.target_actor_id,
      })),
    ).entries(),
  ].sort(
    (left, right) => right[1] - left[1],
  );
  const top = degrees.slice(0, limit);
  const nodes = await loadActors(
    client,
    context.organizationId,
    top.map(([actorId]) => actorId),
  );
  const byId = new Map(nodes.map((node) => [node.actorId, node]));

  return top
    .flatMap(([actorId, connectionCount]) => {
      const actor = byId.get(actorId);

      if (!actor) {
        return [];
      }

      return [{ actor, connectionCount }];
    })
    .sort(
      (left, right) =>
        right.connectionCount - left.connectionCount ||
        left.actor.label.localeCompare(right.actor.label),
    );
}

export async function getSubgraphAroundPerson(
  input: SubgraphInput,
): Promise<SocialGraph> {
  const parsed = parseInput(subgraphSchema, input);
  const scope = await requireActorId(parsed.personId);
  const collected = await collectBoundedSubgraph({
    rootId: scope.actorId,
    depth: parsed.depth ?? 1,
    maxNodes: parsed.maxNodes ?? 25,
    loadEdges: (actorIds) =>
      loadEdgesTouching(scope.client, scope.organizationId, actorIds),
  });
  const nodes = await loadActors(
    scope.client,
    scope.organizationId,
    collected.nodeIds,
  );
  const nodeIds = new Set(nodes.map((node) => node.actorId));

  return graphFrom(
    nodes,
    collected.edges.filter(
      (edge) => nodeIds.has(edge.sourceActorId) && nodeIds.has(edge.targetActorId),
    ),
    collected.truncated,
  );
}

export async function getOrganizationSocialGraph(): Promise<SocialGraph> {
  const context = await getOrganizationContext();
  const client = getServiceClient();
  const [actorResult, edgeRows] = await Promise.all([
    client
      .from("actors")
      .select(actorSelect)
      .eq("organization_id", context.organizationId),
    queryList(
      "Load organization relationships",
      relationshipSchema,
      client
        .from("social_relationships")
        .select(
          "id, source_actor_id, target_actor_id, relationship_type, strength, description, status",
        )
        .eq("organization_id", context.organizationId)
        .eq("status", "active"),
    ),
  ]);

  if (actorResult.error) {
    failQuery(actorResult.error, "Load organization actors");
  }

  const nodes = readRows(
    "Load organization actors",
    actorSchema,
    normalizeActorRows(actorResult.data),
  ).map(toNode);
  const nodeIds = new Set(nodes.map((node) => node.actorId));
  const edges = edgeRows
    .map(toEdge)
    .filter(
      (edge) => nodeIds.has(edge.sourceActorId) && nodeIds.has(edge.targetActorId),
    );

  return graphFrom(nodes, edges, false);
}

export async function getSocialGraphSummary(input?: {
  limit?: number;
}): Promise<SocialGraphSummary> {
  const context = await getOrganizationContext();
  const client = getServiceClient();
  const [actorCount, rows, highlyConnected] = await Promise.all([
    queryCount(
      "Count actors",
      client
        .from("actors")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", context.organizationId),
    ),
    queryList(
      "Load relationship types",
      z.object({ relationship_type: z.enum(SOCIAL_RELATIONSHIP_TYPES) }),
      client
        .from("social_relationships")
        .select("relationship_type")
        .eq("organization_id", context.organizationId)
        .eq("status", "active"),
    ),
    identifyHighlyConnectedMembers({ limit: input?.limit ?? 5 }),
  ]);
  const relationshipsByType = Object.fromEntries(
    SOCIAL_RELATIONSHIP_TYPES.map((type) => [type, 0]),
  ) as SocialGraphSummary["relationshipsByType"];

  for (const row of rows) {
    relationshipsByType[row.relationship_type] += 1;
  }

  return {
    actorCount,
    activeRelationshipCount: rows.length,
    relationshipsByType,
    highlyConnected,
  };
}
