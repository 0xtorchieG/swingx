import type { GraphEdge, GraphNode } from "@/types/organizational-context";

export interface GraphPoint {
  x: number;
  y: number;
}

export const GRAPH_SPACE = {
  width: 1000,
  height: 720,
} as const;

function hashString(value: string): number {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

function unitFromHash(hash: number, salt: number): number {
  const mixed = Math.imul(hash ^ salt, 2246822519);
  return (mixed >>> 0) / 4294967296;
}

export function layoutSocialGraph(
  nodes: readonly GraphNode[],
  edges: readonly Pick<GraphEdge, "sourceActorId" | "targetActorId">[],
  homeGroupByActorId: Readonly<Record<string, string>>,
): Record<string, GraphPoint> {
  const width = GRAPH_SPACE.width;
  const height = GRAPH_SPACE.height;
  const cx = width / 2;
  const cy = height / 2;
  const positions: Record<string, GraphPoint> = {};
  const groupNames = [
    ...new Set(
      nodes.map((node) => homeGroupByActorId[node.actorId] ?? "Ungrouped"),
    ),
  ].sort((left, right) => left.localeCompare(right));
  const groupCenters = new Map<string, GraphPoint>();

  groupNames.forEach((name, index) => {
    const angle = (index / Math.max(groupNames.length, 1)) * Math.PI * 2 - Math.PI / 2;
    const radius = groupNames.length <= 1 ? 0 : 260;
    groupCenters.set(name, {
      x: cx + Math.cos(angle) * radius,
      y: cy + Math.sin(angle) * radius * 0.86,
    });
  });

  const membersByGroup = new Map<string, GraphNode[]>();

  for (const node of nodes) {
    const group = homeGroupByActorId[node.actorId] ?? "Ungrouped";
    const current = membersByGroup.get(group) ?? [];
    current.push(node);
    membersByGroup.set(group, current);
  }

  for (const node of nodes) {
    const group = homeGroupByActorId[node.actorId] ?? "Ungrouped";
    const center = groupCenters.get(group) ?? { x: cx, y: cy };
    const members = membersByGroup.get(group) ?? [node];
    const index = members.findIndex((member) => member.actorId === node.actorId);
    const hash = hashString(node.actorId);
    const ring = 28 + members.length * 3.4;
    const angle =
      members.length === 0
        ? 0
        : (index / members.length) * Math.PI * 2 + unitFromHash(hash, 13) * 0.35;
    const jitter = 8 + unitFromHash(hash, 29) * 18;

    positions[node.actorId] = {
      x: center.x + Math.cos(angle) * (ring + jitter * 0.35),
      y: center.y + Math.sin(angle) * (ring * 0.92 + jitter * 0.3),
    };
  }

  const adjacency = new Map<string, string[]>();

  for (const edge of edges) {
    const source = adjacency.get(edge.sourceActorId) ?? [];
    const target = adjacency.get(edge.targetActorId) ?? [];
    source.push(edge.targetActorId);
    target.push(edge.sourceActorId);
    adjacency.set(edge.sourceActorId, source);
    adjacency.set(edge.targetActorId, target);
  }

  const ids = nodes.map((node) => node.actorId);

  for (let iteration = 0; iteration < 90; iteration += 1) {
    const cooling = 1 - iteration / 90;
    const next: Record<string, GraphPoint> = {};

    for (const id of ids) {
      const point = positions[id];
      if (!point) {
        continue;
      }

      let fx = 0;
      let fy = 0;

      for (const otherId of ids) {
        if (otherId === id) {
          continue;
        }

        const other = positions[otherId];
        if (!other) {
          continue;
        }

        const dx = point.x - other.x;
        const dy = point.y - other.y;
        const distSq = dx * dx + dy * dy + 0.01;
        const dist = Math.sqrt(distSq);
        const force = 720 / distSq;
        fx += (dx / dist) * force;
        fy += (dy / dist) * force;
      }

      for (const neighborId of adjacency.get(id) ?? []) {
        const other = positions[neighborId];
        if (!other) {
          continue;
        }

        const dx = other.x - point.x;
        const dy = other.y - point.y;
        fx += dx * 0.018;
        fy += dy * 0.018;
      }

      const home = groupCenters.get(homeGroupByActorId[id] ?? "Ungrouped");
      if (home) {
        fx += (home.x - point.x) * 0.02;
        fy += (home.y - point.y) * 0.02;
      }

      next[id] = {
        x: Math.min(width - 36, Math.max(36, point.x + fx * 0.55 * cooling)),
        y: Math.min(height - 36, Math.max(36, point.y + fy * 0.55 * cooling)),
      };
    }

    for (const id of ids) {
      const point = next[id];
      if (point) {
        positions[id] = point;
      }
    }
  }

  return fitToSpace(positions, 56);
}

function fitToSpace(
  positions: Record<string, GraphPoint>,
  padding: number,
): Record<string, GraphPoint> {
  const points = Object.values(positions);

  if (points.length === 0) {
    return positions;
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const point of points) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }

  const spanX = Math.max(maxX - minX, 1);
  const spanY = Math.max(maxY - minY, 1);
  const scale = Math.min(
    (GRAPH_SPACE.width - padding * 2) / spanX,
    (GRAPH_SPACE.height - padding * 2) / spanY,
  );
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const fitted: Record<string, GraphPoint> = {};

  for (const [id, point] of Object.entries(positions)) {
    fitted[id] = {
      x: GRAPH_SPACE.width / 2 + (point.x - centerX) * scale,
      y: GRAPH_SPACE.height / 2 + (point.y - centerY) * scale,
    };
  }

  return fitted;
}
