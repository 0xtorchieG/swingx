"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AgentMark, resolveAgentCharacter } from "@/components/agents/characters/agent-character";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { GRAPH_SPACE, layoutSocialGraph } from "@/lib/graph-layout";
import {
  eventsForActor,
  eventsForConnection,
} from "@/lib/interaction-model";
import type {
  InteractionConnection,
  InteractionHistory,
  InteractionPairKind,
} from "@/types/interaction-history";
import type {
  AgentParticipant,
  GraphNode,
  MemberProfile,
} from "@/types/organizational-context";
import { InteractionDetail, participantFromSelection } from "./InteractionDetail";
import { INTERACTION_KIND_FILTERS, INTERACTION_STYLE } from "./interaction-style";
import { networkHref } from "./NetworkModeTabs";

interface InteractionGraphProps {
  nodes: GraphNode[];
  history: InteractionHistory;
  profiles: MemberProfile[];
  agents: AgentParticipant[];
  kind: InteractionPairKind | "all";
  initialPersonId?: string | null;
  initialAgentId?: string | null;
  initialConnectionId?: string | null;
}

export function InteractionGraph({
  nodes,
  history,
  profiles,
  agents,
  kind,
  initialPersonId = null,
  initialAgentId = null,
  initialConnectionId = null,
}: InteractionGraphProps) {
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(
    initialConnectionId ? null : initialPersonId,
  );
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(
    initialConnectionId || initialPersonId ? null : initialAgentId,
  );
  const [selectedConnectionId, setSelectedConnectionId] = useState<string | null>(
    initialConnectionId,
  );
  const [hoverActorId, setHoverActorId] = useState<string | null>(null);
  const [hoverConnectionId, setHoverConnectionId] = useState<string | null>(null);
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const drag = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    panning: boolean;
  } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const profileByActorId = useMemo(
    () =>
      new Map(
        profiles.flatMap((profile) =>
          profile.member.actorId
            ? [[profile.member.actorId, profile] as const]
            : [],
        ),
      ),
    [profiles],
  );
  const profileByPersonId = useMemo(
    () => new Map(profiles.map((profile) => [profile.member.personId, profile])),
    [profiles],
  );
  const agentByActorId = useMemo(
    () => new Map(agents.map((agent) => [agent.actorId, agent])),
    [agents],
  );
  const agentById = useMemo(
    () => new Map(agents.map((agent) => [agent.agentId, agent])),
    [agents],
  );
  const homeGroupByActorId = useMemo(() => {
    const mapping: Record<string, string> = {};

    for (const profile of profiles) {
      if (profile.member.actorId) {
        mapping[profile.member.actorId] = profile.member.groups[0]?.name ?? "Ungrouped";
      }
    }

    for (const agent of agents) {
      mapping[agent.actorId] = "Agents";
    }

    return mapping;
  }, [agents, profiles]);

  const visibleConnections = useMemo(
    () =>
      kind === "all"
        ? history.connections
        : history.connections.filter((connection) => connection.pairKind === kind),
    [history.connections, kind],
  );
  const connectedActorIds = useMemo(() => {
    const ids = new Set<string>();
    for (const connection of visibleConnections) {
      ids.add(connection.sourceActorId);
      ids.add(connection.targetActorId);
    }
    return ids;
  }, [visibleConnections]);
  const graphNodes = useMemo(() => {
    const ids = new Set(connectedActorIds);

    for (const event of history.events) {
      if (kind !== "all" && event.pairKind !== kind) {
        continue;
      }

      for (const participant of event.participants) {
        ids.add(participant.actorId);
      }
    }

    if (selectedPersonId) {
      const profile = profileByPersonId.get(selectedPersonId);
      if (profile?.member.actorId) {
        ids.add(profile.member.actorId);
      }
    }

    if (selectedAgentId) {
      const agent = agentById.get(selectedAgentId);
      if (agent) {
        ids.add(agent.actorId);
      }
    }

    return nodes.filter((node) => ids.has(node.actorId));
  }, [
    agentById,
    connectedActorIds,
    history.events,
    kind,
    nodes,
    profileByPersonId,
    selectedAgentId,
    selectedPersonId,
  ]);
  const positions = useMemo(
    () => layoutSocialGraph(graphNodes, visibleConnections, homeGroupByActorId),
    [graphNodes, homeGroupByActorId, visibleConnections],
  );

  const selectedProfile = selectedPersonId
    ? (profileByPersonId.get(selectedPersonId) ?? null)
    : null;
  const selectedAgent = selectedAgentId
    ? (agentById.get(selectedAgentId) ?? null)
    : null;
  const selectedActorId =
    selectedProfile?.member.actorId ?? selectedAgent?.actorId ?? null;
  const selectedConnection =
    visibleConnections.find((connection) => connection.id === selectedConnectionId) ??
    null;

  const neighborIds = useMemo(() => {
    const next = new Set<string>();

    if (selectedConnection) {
      next.add(selectedConnection.sourceActorId);
      next.add(selectedConnection.targetActorId);
      return next;
    }

    if (!selectedActorId) {
      return next;
    }

    next.add(selectedActorId);

    for (const connection of visibleConnections) {
      if (connection.sourceActorId === selectedActorId) {
        next.add(connection.targetActorId);
      } else if (connection.targetActorId === selectedActorId) {
        next.add(connection.sourceActorId);
      }
    }

    return next;
  }, [selectedActorId, selectedConnection, visibleConnections]);

  const focusParticipant = participantFromSelection({
    actorId: selectedActorId,
    profiles,
    agents,
  });
  const detailEvents = selectedConnection
    ? eventsForConnection(history.events, selectedConnection)
    : selectedActorId
      ? eventsForActor(history.events, selectedActorId)
      : [];

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("view", "interactions");

    if (kind !== "all") {
      url.searchParams.set("kind", kind);
    } else {
      url.searchParams.delete("kind");
    }

    if (selectedPersonId) {
      url.searchParams.set("person", selectedPersonId);
    } else {
      url.searchParams.delete("person");
    }

    if (selectedAgentId) {
      url.searchParams.set("agent", selectedAgentId);
    } else {
      url.searchParams.delete("agent");
    }

    if (selectedConnectionId) {
      url.searchParams.set("connection", selectedConnectionId);
    } else {
      url.searchParams.delete("connection");
    }

    window.history.replaceState(null, "", url);
  }, [kind, selectedAgentId, selectedConnectionId, selectedPersonId]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        clearSelection();
      }

      if (event.key === "+" || event.key === "=") {
        setView((current) => ({ ...current, k: Math.min(3.2, current.k * 1.15) }));
      }

      if (event.key === "-" || event.key === "_") {
        setView((current) => ({ ...current, k: Math.max(0.45, current.k / 1.15) }));
      }
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function clearSelection() {
    setSelectedPersonId(null);
    setSelectedAgentId(null);
    setSelectedConnectionId(null);
  }

  function selectActor(actorId: string) {
    const profile = profileByActorId.get(actorId);
    const agent = agentByActorId.get(actorId);
    setSelectedConnectionId(null);

    if (profile) {
      setSelectedPersonId(profile.member.personId);
      setSelectedAgentId(null);
      return;
    }

    if (agent) {
      setSelectedAgentId(agent.agentId);
      setSelectedPersonId(null);
      return;
    }

    clearSelection();
  }

  function selectConnection(connection: InteractionConnection) {
    setSelectedConnectionId(connection.id);
    setSelectedPersonId(null);
    setSelectedAgentId(null);
  }

  function onWheel(event: React.WheelEvent<SVGSVGElement>) {
    event.preventDefault();
    const svg = svgRef.current;

    if (!svg) {
      return;
    }

    const bounds = svg.getBoundingClientRect();
    const point = {
      x: ((event.clientX - bounds.left) / bounds.width) * GRAPH_SPACE.width,
      y: ((event.clientY - bounds.top) / bounds.height) * GRAPH_SPACE.height,
    };
    const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
    const nextK = Math.min(3.2, Math.max(0.45, view.k * factor));
    const nextX = point.x - ((point.x - view.x) * nextK) / view.k;
    const nextY = point.y - ((point.y - view.y) * nextK) / view.k;
    setView({ x: nextX, y: nextY, k: nextK });
  }

  const showLabels = view.k >= 1.35;
  const hasConnections = visibleConnections.length > 0;
  const hasEvents = history.events.length > 0;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section className="panel overflow-hidden rounded-[28px]">
        <div className="flex flex-col gap-3 border-b border-line px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-medium text-foam">Shared work</h2>
            <p className="text-xs text-muted-foreground">
              Lines are contributions, not social ties · scroll to zoom · select a
              connection or person
            </p>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" size="sm">
                View
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={() =>
                  setView((current) => ({ ...current, k: Math.min(3.2, current.k * 1.2) }))
                }
              >
                Zoom in
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  setView((current) => ({ ...current, k: Math.max(0.45, current.k / 1.2) }))
                }
              >
                Zoom out
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  setView({ x: 0, y: 0, k: 1 });
                  clearSelection();
                }}
              >
                Reset
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <KindFilters kind={kind} personId={selectedPersonId} agentId={selectedAgentId} />
        {!hasEvents ? (
          <div className="px-5 py-8">
            <EmptyState
              title="No shared work recorded yet"
              body="When people and agents contribute to a club objective, those moments will appear here as temporary connections. Relationships stay on the other view."
            />
          </div>
        ) : !hasConnections ? (
          <div className="px-5 py-8">
            <EmptyState
              title="Nothing in this filter"
              body="There is recorded work, but not of this kind. Try All shared work, or open Activity for the chronological story."
            />
          </div>
        ) : (
          <svg
            ref={svgRef}
            role="img"
            aria-label="Shared work between SwingX Rowing Club people and agents"
            viewBox={`0 0 ${GRAPH_SPACE.width} ${GRAPH_SPACE.height}`}
            className="h-[min(58vh,640px)] min-h-[320px] w-full touch-none bg-[radial-gradient(ellipse_at_center,rgba(208,139,118,0.08),transparent_58%)]"
            onWheel={onWheel}
            onPointerDown={(event) => {
              if (event.button !== 0) {
                return;
              }

              drag.current = {
                pointerId: event.pointerId,
                startX: event.clientX,
                startY: event.clientY,
                originX: view.x,
                originY: view.y,
                panning: false,
              };
            }}
            onPointerMove={(event) => {
              const state = drag.current;
              if (!state || state.pointerId !== event.pointerId) {
                return;
              }

              const dx = event.clientX - state.startX;
              const dy = event.clientY - state.startY;

              if (!state.panning && Math.hypot(dx, dy) < 4) {
                return;
              }

              if (!state.panning) {
                state.panning = true;
                event.currentTarget.setPointerCapture(event.pointerId);
              }
              const svg = svgRef.current;

              if (!svg) {
                return;
              }

              const bounds = svg.getBoundingClientRect();
              setView((current) => ({
                ...current,
                x: state.originX - (dx / bounds.width) * GRAPH_SPACE.width,
                y: state.originY - (dy / bounds.height) * GRAPH_SPACE.height,
              }));
            }}
            onPointerUp={(event) => {
              const state = drag.current;
              if (state && !state.panning && event.target === event.currentTarget) {
                clearSelection();
              }
              drag.current = null;
            }}
          >
            <g transform={`translate(${-view.x * view.k} ${-view.y * view.k}) scale(${view.k})`}>
              {visibleConnections.map((connection) => {
                const source = positions[connection.sourceActorId];
                const target = positions[connection.targetActorId];
                if (!source || !target) {
                  return null;
                }

                const style = INTERACTION_STYLE[connection.pairKind];
                const related =
                  (!selectedActorId && !selectedConnection) ||
                  (selectedConnection
                    ? connection.id === selectedConnection.id
                    : neighborIds.has(connection.sourceActorId) &&
                      neighborIds.has(connection.targetActorId) &&
                      (connection.sourceActorId === selectedActorId ||
                        connection.targetActorId === selectedActorId));
                const dimmed = Boolean(selectedActorId || selectedConnection) && !related;
                const active =
                  connection.id === selectedConnectionId ||
                  connection.id === hoverConnectionId;
                const path = curvePath(source, target, connection.id);

                return (
                  <g key={connection.id}>
                    <path
                      d={path}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={14}
                      className="cursor-pointer"
                      onClick={(event) => {
                        event.stopPropagation();
                        selectConnection(connection);
                      }}
                      onMouseEnter={() => setHoverConnectionId(connection.id)}
                      onMouseLeave={() => setHoverConnectionId(null)}
                    />
                    <path
                      d={path}
                      fill="none"
                      stroke={style.color}
                      strokeWidth={active ? style.width + 0.8 : style.width}
                      strokeDasharray={style.dashed ? "7 6" : undefined}
                      strokeOpacity={dimmed ? 0.08 : active ? 0.95 : 0.55}
                      className="pointer-events-none"
                    />
                  </g>
                );
              })}
              {graphNodes.map((node) => {
                const point = positions[node.actorId];
                if (!point) {
                  return null;
                }

                const profile = profileByActorId.get(node.actorId);
                const isHuman = node.actorType === "human";
                const inactive = profile?.member.membershipStatus === "inactive";
                const isSelected = node.actorId === selectedActorId;
                const inConnection =
                  selectedConnection
                    ? neighborIds.has(node.actorId)
                    : selectedActorId
                      ? neighborIds.has(node.actorId)
                      : connectedActorIds.has(node.actorId);
                const isNeighbor = selectedActorId || selectedConnection ? inConnection : true;
                const isHover = node.actorId === hoverActorId;
                const labelVisible = showLabels || isSelected || isHover;

                return (
                  <g
                    key={node.actorId}
                    transform={`translate(${point.x} ${point.y})`}
                    className="cursor-pointer"
                    tabIndex={0}
                    role="button"
                    aria-label={node.label}
                    aria-pressed={isSelected}
                    onClick={(event) => {
                      event.stopPropagation();
                      selectActor(node.actorId);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        selectActor(node.actorId);
                      }
                    }}
                    onMouseEnter={() => setHoverActorId(node.actorId)}
                    onMouseLeave={() => setHoverActorId(null)}
                  >
                    <circle r="16" fill="transparent" />
                    {isHuman ? (
                      <circle
                        r={isSelected ? 13 : 9}
                        fill={inactive ? "#173044" : isSelected ? "#9fd4cc" : "#6eafa6"}
                        stroke={inactive ? "#d08b76" : "#e7eef3"}
                        strokeWidth={isSelected ? 2 : 1}
                        opacity={isNeighbor ? 1 : 0.16}
                      />
                    ) : (
                      <g opacity={isNeighbor ? 1 : 0.16} transform="translate(-14 -16) scale(0.24)">
                        {isSelected ? (
                          <circle cx="60" cy="68" r="48" fill="none" stroke="#e7eef3" strokeWidth="3" />
                        ) : null}
                        <AgentMark
                          character={resolveAgentCharacter({
                            definitionId: agentByActorId.get(node.actorId)?.definitionId,
                            name: node.label,
                          })}
                        />
                      </g>
                    )}
                    {labelVisible ? (
                      <text
                        y={20}
                        textAnchor="middle"
                        className="pointer-events-none"
                        fill="#e8f4f2"
                        fontSize={10}
                        opacity={isNeighbor ? 0.95 : 0.2}
                      >
                        {node.label}
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </g>
          </svg>
        )}
        <InteractionLegend />
      </section>
      <InteractionDetail
        connection={selectedConnection}
        focus={focusParticipant}
        events={detailEvents}
        onClose={clearSelection}
      />
    </div>
  );
}

function KindFilters({
  kind,
  personId,
  agentId,
}: {
  kind: InteractionPairKind | "all";
  personId: string | null;
  agentId: string | null;
}) {
  return (
    <div className="flex flex-wrap gap-1 border-b border-line px-5 py-2">
      {INTERACTION_KIND_FILTERS.map((item) => {
        const active = kind === item.id;
        return (
          <Link
            key={item.id}
            href={networkHref({
              view: "interactions",
              kind: item.id,
              personId,
              agentId,
            })}
            className={`rounded-full px-3 py-1 text-xs ${
              active ? "bg-foam/10 text-foam" : "text-mist hover:text-foam"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}

function InteractionLegend() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line px-5 py-3 text-xs text-mist">
      <span className="flex items-center gap-2">
        <span className="size-2.5 rounded-full bg-teal" /> Human
      </span>
      <span className="flex items-center gap-2">
        {(["coordinator", "planner", "communications"] as const).map((character) => (
          <svg key={character} width="18" height="18" viewBox="0 0 120 120" aria-hidden="true">
            <AgentMark character={character} />
          </svg>
        ))}
        Agents
      </span>
      {(Object.keys(INTERACTION_STYLE) as InteractionPairKind[]).map((id) => {
        const style = INTERACTION_STYLE[id];
        return (
          <span key={id} className="flex items-center gap-2">
            <span
              className="inline-block w-6 border-t-2 border-dashed"
              style={{ borderColor: style.color }}
            />
            {style.label}
          </span>
        );
      })}
    </div>
  );
}

function curvePath(
  source: { x: number; y: number },
  target: { x: number; y: number },
  seed: string,
): string {
  const mx = (source.x + target.x) / 2;
  const my = (source.y + target.y) / 2;
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const length = Math.hypot(dx, dy) || 1;
  const bend = 18 + (hashSeed(seed) % 16);
  const cx = mx - (dy / length) * bend;
  const cy = my + (dx / length) * bend;
  return `M ${source.x} ${source.y} Q ${cx} ${cy} ${target.x} ${target.y}`;
}

function hashSeed(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 33 + value.charCodeAt(index)) >>> 0;
  }
  return hash;
}
