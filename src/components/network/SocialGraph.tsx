"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AgentDetail } from "@/components/agents/AgentDetail";
import { AgentMark, resolveAgentCharacter } from "@/components/agents/characters/agent-character";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { GRAPH_SPACE, layoutSocialGraph } from "@/lib/graph-layout";
import type {
  AgentParticipant,
  AgentRunSummary,
  GraphEdge,
  GraphNode,
  MemberProfile,
} from "@/types/organizational-context";
import { PersonDetail } from "@/components/people/PersonDetail";
import { RELATIONSHIP_LEGEND, RELATIONSHIP_STYLE } from "./relationship-style";

interface SocialGraphProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  profiles: MemberProfile[];
  agents: AgentParticipant[];
  runsByAgentId: Record<string, AgentRunSummary[]>;
  initialPersonId?: string | null;
  initialAgentId?: string | null;
}

export function SocialGraph({
  nodes,
  edges,
  profiles,
  agents,
  runsByAgentId,
  initialPersonId = null,
  initialAgentId = null,
}: SocialGraphProps) {
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(
    initialPersonId,
  );
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(
    initialPersonId ? null : initialAgentId,
  );
  const [hoverActorId, setHoverActorId] = useState<string | null>(null);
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

  const profileByPersonId = useMemo(
    () => new Map(profiles.map((profile) => [profile.member.personId, profile])),
    [profiles],
  );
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
  const positions = useMemo(
    () => layoutSocialGraph(nodes, edges, homeGroupByActorId),
    [nodes, edges, homeGroupByActorId],
  );
  const selectedProfile = selectedPersonId
    ? (profileByPersonId.get(selectedPersonId) ?? null)
    : null;
  const selectedAgent = selectedAgentId
    ? (agentById.get(selectedAgentId) ?? null)
    : null;
  const selectedActorId =
    selectedProfile?.member.actorId ?? selectedAgent?.actorId ?? null;
  const neighborIds = useMemo(() => {
    const next = new Set<string>();

    if (!selectedActorId) {
      return next;
    }

    next.add(selectedActorId);

    for (const edge of edges) {
      if (edge.sourceActorId === selectedActorId) {
        next.add(edge.targetActorId);
      } else if (edge.targetActorId === selectedActorId) {
        next.add(edge.sourceActorId);
      }
    }

    return next;
  }, [edges, selectedActorId]);

  useEffect(() => {
    const url = new URL(window.location.href);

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

    window.history.replaceState(null, "", url);
  }, [selectedAgentId, selectedPersonId]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSelectedPersonId(null);
        setSelectedAgentId(null);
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
  }

  function selectActor(actorId: string) {
    const profile = profileByActorId.get(actorId);
    const agent = agentByActorId.get(actorId);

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

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section className="panel overflow-hidden rounded-[28px]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
          <div>
            <h2 className="text-sm font-medium text-foam">Living network</h2>
            <p className="text-xs text-muted-foreground">
              Scroll to zoom · drag to pan · select a person or agent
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
                onClick={() => setView((current) => ({ ...current, k: Math.min(3.2, current.k * 1.2) }))}
              >
                Zoom in
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setView((current) => ({ ...current, k: Math.max(0.45, current.k / 1.2) }))}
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
        <svg
          ref={svgRef}
          role="img"
          aria-label="Social network of SwingX Rowing Club people and agents"
          viewBox={`0 0 ${GRAPH_SPACE.width} ${GRAPH_SPACE.height}`}
          className="h-[min(58vh,640px)] min-h-[320px] w-full touch-none bg-[radial-gradient(ellipse_at_center,rgba(111,175,166,0.08),transparent_58%)]"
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
            event.currentTarget.setPointerCapture(event.pointerId);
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

            state.panning = true;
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
            {edges.map((edge) => {
              const source = positions[edge.sourceActorId];
              const target = positions[edge.targetActorId];
              if (!source || !target) {
                return null;
              }

              const style = RELATIONSHIP_STYLE[edge.relationshipType];
              const related =
                !selectedActorId ||
                ((edge.sourceActorId === selectedActorId ||
                  edge.targetActorId === selectedActorId) &&
                  neighborIds.has(edge.sourceActorId) &&
                  neighborIds.has(edge.targetActorId));
              const dimmed = Boolean(selectedActorId) && !related;

              return (
                <line
                  key={edge.id}
                  x1={source.x}
                  y1={source.y}
                  x2={target.x}
                  y2={target.y}
                  stroke={style.color}
                  strokeWidth={style.width}
                  strokeDasharray={style.dashed ? "4 4" : undefined}
                  strokeOpacity={dimmed ? 0.08 : selectedActorId ? 0.9 : 0.45}
                />
              );
            })}
            {nodes.map((node) => {
              const point = positions[node.actorId];
              if (!point) {
                return null;
              }

              const profile = profileByActorId.get(node.actorId);
              const isHuman = node.actorType === "human";
              const inactive = profile?.member.membershipStatus === "inactive";
              const isSelected = node.actorId === selectedActorId;
              const isNeighbor = selectedActorId ? neighborIds.has(node.actorId) : true;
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
                      opacity={isNeighbor ? 1 : 0.18}
                    />
                  ) : (
                    <g opacity={isNeighbor ? 1 : 0.18} transform="translate(-14 -16) scale(0.24)">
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
        <GraphLegend />
      </section>
      {selectedProfile ? (
        <PersonDetail
          profile={selectedProfile}
          onClose={clearSelection}
        />
      ) : selectedAgent ? (
        <AgentDetail
          agent={selectedAgent}
          recentRuns={runsByAgentId[selectedAgent.agentId] ?? []}
          suggestedPrompt={selectedAgent.suggestedPrompt}
          onClose={clearSelection}
        />
      ) : (
        <aside className="panel hidden rounded-[28px] p-6 xl:block">
          <p className="text-[11px] uppercase tracking-[0.2em] text-teal">Select a participant</p>
          <h2 className="mt-2 text-xl font-semibold tracking-tight">The club is a living network</h2>
          <p className="mt-3 text-sm leading-6 text-mist">
            Fifty people and three AI agents share this organization. Choose a
            human to see their ties, or an agent to see its role and ask it to help.
          </p>
        </aside>
      )}
    </div>
  );
}

function GraphLegend() {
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
      <span className="flex items-center gap-2">
        <span className="size-2.5 rounded-full border border-coral bg-ocean-800" /> Inactive
      </span>
      {RELATIONSHIP_LEGEND.map((item) => {
        const style = RELATIONSHIP_STYLE[item.type];
        return (
          <span key={item.type} className="flex items-center gap-2">
            <span
              className="inline-block w-6 border-t-2"
              style={{
                borderColor: style.color,
                borderStyle: style.dashed ? "dashed" : "solid",
              }}
            />
            {item.label}
          </span>
        );
      })}
    </div>
  );
}
