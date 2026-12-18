import type {
  ParticipantType,
  SocialRelationshipType,
} from "@/types/organization";
import type {
  GraphEdge,
  GraphNode,
  MemberRelationship,
  RelationshipDirection,
  SocialGraph,
} from "@/types/organizational-context";

export const SYMMETRIC_RELATIONSHIP_TYPES = new Set<SocialRelationshipType>([
  "FRIENDS_WITH",
  "TRAINS_WITH",
  "COLLABORATES_WITH",
  "BOAT_MATES_WITH",
]);

export function isSymmetricRelationship(type: SocialRelationshipType): boolean {
  return SYMMETRIC_RELATIONSHIP_TYPES.has(type);
}

export function labelForActor(actor: {
  actorType: ParticipantType;
  personLabel: string | null;
  agentLabel: string | null;
}): string {
  if (actor.actorType === "agent") {
    return actor.agentLabel ?? "Agent";
  }

  return actor.personLabel ?? "Member";
}

export function directionFor(
  edge: Pick<GraphEdge, "symmetric" | "sourceActorId">,
  viewerActorId: string,
): RelationshipDirection {
  if (edge.symmetric) {
    return "symmetric";
  }

  return edge.sourceActorId === viewerActorId ? "outgoing" : "incoming";
}

export function neighborIds(
  actorId: string,
  edges: readonly GraphEdge[],
): Set<string> {
  const neighbors = new Set<string>();

  for (const edge of edges) {
    if (edge.sourceActorId === actorId) {
      neighbors.add(edge.targetActorId);
    } else if (edge.targetActorId === actorId) {
      neighbors.add(edge.sourceActorId);
    }
  }

  return neighbors;
}

export function mutualActorIds(
  leftNeighborIds: ReadonlySet<string>,
  rightNeighborIds: ReadonlySet<string>,
  excluded: ReadonlySet<string>,
): string[] {
  const mutual: string[] = [];

  for (const actorId of leftNeighborIds) {
    if (rightNeighborIds.has(actorId) && !excluded.has(actorId)) {
      mutual.push(actorId);
    }
  }

  return mutual;
}

export function degreeByActor(
  edges: readonly Pick<GraphEdge, "sourceActorId" | "targetActorId">[],
): Map<string, number> {
  const neighbors = new Map<string, Set<string>>();

  const add = (from: string, to: string) => {
    const existing = neighbors.get(from) ?? new Set<string>();
    existing.add(to);
    neighbors.set(from, existing);
  };

  for (const edge of edges) {
    add(edge.sourceActorId, edge.targetActorId);
    add(edge.targetActorId, edge.sourceActorId);
  }

  return new Map([...neighbors].map(([actorId, set]) => [actorId, set.size]));
}

export function spanningEdges(
  edges: readonly GraphEdge[],
  left: ReadonlySet<string>,
  right: ReadonlySet<string>,
): GraphEdge[] {
  return edges.filter((edge) => {
    const sourceLeft = left.has(edge.sourceActorId);
    const sourceRight = right.has(edge.sourceActorId);
    const targetLeft = left.has(edge.targetActorId);
    const targetRight = right.has(edge.targetActorId);

    return (sourceLeft && targetRight) || (sourceRight && targetLeft);
  });
}

export function edgesWithin(
  edges: readonly GraphEdge[],
  actorIds: ReadonlySet<string>,
): GraphEdge[] {
  return edges.filter(
    (edge) =>
      actorIds.has(edge.sourceActorId) && actorIds.has(edge.targetActorId),
  );
}

export function relationshipsForViewer(
  viewerActorId: string,
  graph: SocialGraph,
): MemberRelationship[] {
  const nodes = new Map(graph.nodes.map((node) => [node.actorId, node]));
  const relationships: MemberRelationship[] = [];

  for (const edge of graph.edges) {
    const otherId =
      edge.sourceActorId === viewerActorId
        ? edge.targetActorId
        : edge.targetActorId === viewerActorId
          ? edge.sourceActorId
          : null;

    if (!otherId) {
      continue;
    }

    const other = nodes.get(otherId);

    if (!other) {
      continue;
    }

    relationships.push({
      id: edge.id,
      relationshipType: edge.relationshipType,
      status: edge.status,
      strength: edge.strength,
      description: edge.description,
      direction: directionFor(edge, viewerActorId),
      other,
    });
  }

  return relationships;
}

export function sortGraph(graph: SocialGraph): SocialGraph {
  return {
    nodes: [...graph.nodes].sort(
      (left, right) =>
        left.label.localeCompare(right.label) ||
        left.actorId.localeCompare(right.actorId),
    ),
    edges: [...graph.edges].sort(
      (left, right) =>
        left.relationshipType.localeCompare(right.relationshipType) ||
        left.id.localeCompare(right.id),
    ),
    truncated: graph.truncated,
  };
}

export async function collectBoundedSubgraph(options: {
  rootId: string;
  depth: number;
  maxNodes: number;
  loadEdges: (actorIds: readonly string[]) => Promise<GraphEdge[]>;
}): Promise<{ nodeIds: string[]; edges: GraphEdge[]; truncated: boolean }> {
  const nodeIds = new Set<string>([options.rootId]);
  const edgesById = new Map<string, GraphEdge>();
  let frontier = [options.rootId];
  let truncated = false;

  for (let depth = 0; depth < options.depth; depth += 1) {
    if (frontier.length === 0) {
      break;
    }

    const loaded = await options.loadEdges(frontier);
    const nextFrontier: string[] = [];

    for (const edge of loaded) {
      edgesById.set(edge.id, edge);

      for (const endpoint of [edge.sourceActorId, edge.targetActorId]) {
        if (nodeIds.has(endpoint)) {
          continue;
        }

        if (nodeIds.size >= options.maxNodes) {
          truncated = true;
          continue;
        }

        nodeIds.add(endpoint);
        nextFrontier.push(endpoint);
      }
    }

    frontier = nextFrontier;
  }

  const edges = [...edgesById.values()].filter(
    (edge) => nodeIds.has(edge.sourceActorId) && nodeIds.has(edge.targetActorId),
  );

  return { nodeIds: [...nodeIds], edges, truncated };
}

export function emptyGraph(): SocialGraph {
  return { nodes: [], edges: [], truncated: false };
}

export function assertActorShape(node: GraphNode): boolean {
  if (node.actorType === "human") {
    return node.personId !== null && node.agentId === null;
  }

  return node.agentId !== null && node.personId === null;
}
