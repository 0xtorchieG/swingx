"use client";

import { useState } from "react";
import { PolarAngleAxis, PolarGrid, Radar, RadarChart } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { GroupSummary, MemberDirectoryEntry } from "@/types/organizational-context";

type Measure = "members" | "active";

const config = {
  members: { label: "Members", color: "var(--chart-1)" },
  active: { label: "Active members", color: "var(--chart-5)" },
} satisfies ChartConfig;

function compactLabel(name: string): string {
  const primary = name.split("&")[0]?.trim() ?? name;
  const word = primary.split(/\s+/)[0] ?? primary;
  return word.length > 14 ? `${word.slice(0, 13)}…` : word;
}

export function GroupRadar({
  groups,
  members,
  directoryComplete,
}: {
  groups: GroupSummary[];
  members: MemberDirectoryEntry[];
  directoryComplete: boolean;
}) {
  const [measure, setMeasure] = useState<Measure>("members");
  const activeByGroup = new Map<string, number>();

  if (directoryComplete) {
    for (const member of members) {
      if (member.membershipStatus !== "active") {
        continue;
      }

      for (const group of member.groups) {
        activeByGroup.set(group.id, (activeByGroup.get(group.id) ?? 0) + 1);
      }
    }
  }

  const data = groups.map((group) => ({
    group: compactLabel(group.name),
    fullName: group.name,
    members: group.memberCount,
    active: activeByGroup.get(group.id) ?? 0,
  }));

  if (groups.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No groups are recorded, so there is no composition to chart.
      </p>
    );
  }

  const showActive = directoryComplete && measure === "active";
  const dataKey = showActive ? "active" : "members";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <p className="max-w-md text-sm leading-6 text-muted-foreground">
          Relative participation. A larger wedge means more people in the group.
          It does not describe quality or performance.
        </p>
        {directoryComplete ? (
          <Tabs value={measure} onValueChange={(value) => setMeasure(value as Measure)}>
            <TabsList>
              <TabsTrigger value="members">Members</TabsTrigger>
              <TabsTrigger value="active">Active</TabsTrigger>
            </TabsList>
          </Tabs>
        ) : null}
      </div>
      <ChartContainer config={config} className="mx-auto aspect-square w-full max-w-[440px] overflow-visible">
        <RadarChart data={data} outerRadius="62%" margin={{ top: 28, right: 40, bottom: 28, left: 40 }}>
          <PolarGrid stroke="var(--border)" />
          <PolarAngleAxis
            dataKey="group"
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
          />
          <Radar
            name={showActive ? "Active members" : "Members"}
            dataKey={dataKey}
            stroke={`var(--color-${dataKey})`}
            fill={`var(--color-${dataKey})`}
            fillOpacity={0.38}
          />
          <ChartTooltip
            content={
              <ChartTooltipContent
                labelFormatter={(_label, payload) => {
                  const row = payload?.[0]?.payload as { fullName?: string } | undefined;
                  return row?.fullName ?? "";
                }}
              />
            }
          />
        </RadarChart>
      </ChartContainer>
      {!directoryComplete ? (
        <p className="text-xs text-muted-foreground">
          Showing total membership. The directory in this view is incomplete, so
          active-member counts are not charted.
        </p>
      ) : null}
    </div>
  );
}
