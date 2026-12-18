"use client";

import { useId, useMemo, useState } from "react";
import {
  AgentCharacter,
  AgentMark,
  resolveAgentCharacter,
  type AgentCharacterId,
} from "@/components/agents/characters/agent-character";
import type { ActivityRecord, AgentParticipant } from "@/types/organizational-context";

const AREAS = [
  "Coordination",
  "Events",
  "Communications",
  "Coaching",
  "Community",
  "Operations",
] as const;

type Area = (typeof AREAS)[number] | "Unclassified";

interface SwarmPoint {
  id: string;
  summary: string;
  activityType: string;
  actorType: ActivityRecord["actorType"];
  actorLabel: string;
  character: AgentCharacterId | null;
  area: Area;
  createdAt: string;
  x: number;
  y: number;
}

function classify(activity: ActivityRecord): Area {
  const text = `${activity.activityType} ${activity.summary} ${activity.entityType ?? ""}`.toLowerCase();

  if (/event|regatta|open day|rowing day/.test(text)) {
    return "Events";
  }

  if (/communicat|invitation|newsletter|message draft|announcement/.test(text)) {
    return "Communications";
  }

  if (/coach|training|squad session/.test(text)) {
    return "Coaching";
  }

  if (/community|volunteer|social/.test(text)) {
    return "Community";
  }

  if (/equipment|safety|finance|treasur|board|govern|operation/.test(text)) {
    return "Operations";
  }

  if (/coordinat|goal|initiative|collaborat|membership|role/.test(text)) {
    return "Coordination";
  }

  return "Unclassified";
}

function formatStamp(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function layout(activities: ActivityRecord[], agents: AgentParticipant[]): SwarmPoint[] {
  const agentByActor = new Map(agents.map((agent) => [agent.actorId, agent]));
  const classified = activities.map((activity) => ({
    activity,
    area: classify(activity),
  }));
  const areas = [...AREAS, "Unclassified" as const].filter((area) =>
    classified.some((item) => item.area === area),
  );
  const width = 640;
  const height = 280;
  const padX = 36;
  const padY = 28;
  const times = activities
    .map((activity) => new Date(activity.createdAt).getTime())
    .filter((time) => !Number.isNaN(time));
  const min = times.length > 0 ? Math.min(...times) : 0;
  const max = times.length > 0 ? Math.max(...times) : 1;
  const span = Math.max(1, max - min);

  return areas.flatMap((area, areaIndex) => {
    const column = classified.filter((item) => item.area === area);
    const center =
      areas.length === 1
        ? width / 2
        : padX + (areaIndex * (width - padX * 2)) / (areas.length - 1);
    const placed: Array<{ x: number; y: number }> = [];

    return column.map(({ activity }) => {
      const time = new Date(activity.createdAt).getTime();
      const ratio = Number.isNaN(time) ? 0.5 : (time - min) / span;
      const y = padY + (1 - ratio) * (height - padY * 2);
      let x = center;
      let step = 0;
      let side = 1;

      while (
        placed.some((point) => Math.hypot(point.x - x, point.y - y) < 16) &&
        step < 10
      ) {
        step += 1;
        x = center + side * step * 14;
        side *= -1;
      }

      placed.push({ x, y });
      const agent = activity.actorId ? agentByActor.get(activity.actorId) : undefined;

      return {
        id: activity.id,
        summary: activity.summary,
        activityType: activity.activityType,
        actorType: activity.actorType,
        actorLabel: agent?.name ?? (activity.actorType === "agent" ? "Agent" : "Human"),
        character: agent
          ? resolveAgentCharacter({ definitionId: agent.definitionId, name: agent.name })
          : activity.actorType === "agent"
            ? null
            : null,
        area,
        createdAt: activity.createdAt,
        x,
        y,
      };
    });
  });
}

export function ContributionBeeswarm({
  activities,
  agents,
}: {
  activities: ActivityRecord[];
  agents: AgentParticipant[];
}) {
  const gradientId = useId();
  const points = useMemo(() => layout(activities, agents), [activities, agents]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = points.find((point) => point.id === selectedId) ?? null;

  if (activities.length === 0) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-border px-5 py-8">
        <p className="text-sm font-medium text-foreground">No recorded contributions yet</p>
        <p className="max-w-xl text-sm leading-6 text-muted-foreground">
          This swarm shows persisted organizational activities, one dot per record,
          placed by the area named in the activity. Human and agent dots are drawn
          apart. Tool-call counts are not used, and nothing is filled in when the
          activity log is empty.
        </p>
      </div>
    );
  }

  const stamps = activities
    .map((activity) => new Date(activity.createdAt))
    .filter((date) => !Number.isNaN(date.getTime()))
    .sort((left, right) => left.getTime() - right.getTime());
  const period =
    stamps.length === 0
      ? "Recorded activities"
      : `${formatStamp(stamps[0].toISOString())} – ${formatStamp(stamps[stamps.length - 1].toISOString())}`;
  const areas = [...new Set(points.map((point) => point.area))];

  return (
    <div className="flex flex-col gap-3">
      <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
        Each dot is one persisted activity in {period}. Columns are areas inferred
        from the activity type and summary. This is distribution, not value, and
        tool calls are not counted.
      </p>
      <div className="overflow-x-auto">
        <svg
          viewBox="0 0 640 320"
          role="img"
          aria-label="Distribution of recorded human and agent activities"
          className="h-auto min-w-[520px] w-full"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-1)" stopOpacity="0.05" />
              <stop offset="100%" stopColor="var(--chart-1)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="640" height="280" fill={`url(#${gradientId})`} rx="16" />
          {areas.map((area) => {
            const column = points.filter((point) => point.area === area);
            const x = column[0]?.x ?? 0;

            return (
              <text
                key={area}
                x={x}
                y="308"
                textAnchor="middle"
                fill="var(--muted-foreground)"
                fontSize="11"
              >
                {area}
              </text>
            );
          })}
          {points.map((point) => {
            const active = point.id === selectedId;

            return (
              <g
                key={point.id}
                transform={`translate(${point.x} ${point.y})`}
                tabIndex={0}
                role="button"
                aria-pressed={active}
                aria-label={`${point.actorLabel}: ${point.summary}`}
                className="cursor-pointer focus:outline-none"
                onClick={() => setSelectedId(point.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setSelectedId(point.id);
                  }
                }}
              >
                {point.actorType === "agent" && point.character ? (
                  <g transform="translate(-11 -13) scale(0.18)">
                    <AgentMark character={point.character} />
                  </g>
                ) : (
                  <circle
                    r={active ? 8 : 6}
                    fill="var(--chart-1)"
                    stroke="var(--foreground)"
                    strokeWidth={active ? 1.5 : 0.6}
                  />
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-chart-1" /> Human activity
        </span>
        <span className="flex items-center gap-2">
          <AgentCharacter character="coordinator" size="sm" title="Agent activity" />
          Agent activity
        </span>
      </div>
      {selected ? (
        <div className="rounded-xl border border-border bg-secondary/60 px-4 py-3 text-sm">
          <p className="font-medium text-foreground">{selected.summary}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {selected.actorLabel} · {selected.actorType} · {selected.area} ·{" "}
            {selected.activityType} · {formatStamp(selected.createdAt)}
          </p>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Select a dot to read the activity.</p>
      )}
    </div>
  );
}
