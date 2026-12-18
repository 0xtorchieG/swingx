import { ContributionBeeswarm } from "@/components/charts/contribution-beeswarm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge } from "@/components/ui/badge";
import {
  filterEvents,
  originLabel,
  pairKindLabel,
} from "@/lib/interaction-model";
import type {
  InteractionEvent,
  InteractionHistory,
  InteractionOrigin,
  InteractionPairKind,
} from "@/types/interaction-history";
import type { ActivityPage, AgentParticipant } from "@/types/organizational-context";
import { ActivityFilters } from "./ActivityFilters";

export function ActivityView({
  activities,
  interactions,
  agents,
  kind,
  origin,
}: {
  activities: ActivityPage;
  interactions: InteractionHistory;
  agents: AgentParticipant[];
  kind: "all" | InteractionPairKind;
  origin: "all" | InteractionOrigin;
}) {
  const events = filterEvents(interactions.events, { pairKind: kind, origin });
  const swarmActivities =
    interactions.events.length > 0
      ? events.map(eventToActivity)
      : kind === "all" && origin === "all"
        ? activities.items
        : [];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Activity"
        title="What the organization has done"
        description="A chronological record of contributions. Demo history is seeded illustration; live work comes from actual agent runs and collaborations."
      />
      {swarmActivities.length > 0 ? (
        <Card className="shadow-panel">
          <CardHeader>
            <CardTitle>Contribution swarm</CardTitle>
          </CardHeader>
          <CardContent>
            <ContributionBeeswarm activities={swarmActivities} agents={agents} />
          </CardContent>
        </Card>
      ) : null}
      <ActivityFilters kind={kind} origin={origin} />
      {events.length > 0 ? (
        <ol className="flex flex-col gap-3">
          {events.map((item) => (
            <li key={item.id} className="panel rounded-2xl px-5 py-4">
              <p className="text-sm leading-6 text-foam">{item.summary}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Badge variant="outline">{originLabel(item.origin)}</Badge>
                {item.pairKind ? (
                  <Badge variant="outline">{pairKindLabel(item.pairKind)}</Badge>
                ) : (
                  <Badge variant="outline">
                    {item.participants[0]?.actorType === "human" ? "Person" : "Agent"}
                  </Badge>
                )}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {item.participants.length > 0
                  ? item.participants.map((participant) => participant.displayName).join(" · ")
                  : "Club"}
                {" · "}
                {formatStamp(item.occurredAt)}
              </p>
              {item.relatedObjective ? (
                <p className="mt-1 text-xs leading-5 text-mist">
                  Related to {item.relatedObjective.title}
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      ) : (
        <EmptyState
          title={emptyTitle(kind, origin, interactions.events.length)}
          body={emptyBody(kind, origin, interactions.events.length)}
        />
      )}
    </div>
  );
}

function eventToActivity(event: InteractionEvent): ActivityPage["items"][number] {
  const actor = event.participants[0];

  return {
    id: event.id,
    actorType: actor?.actorType ?? "agent",
    actorId: actor?.actorId ?? null,
    activityType: event.pairKind ?? "contribution",
    summary: event.summary,
    entityType: event.relatedObjective?.kind ?? null,
    entityId: event.relatedObjective?.id ?? null,
    metadata: { origin: event.origin },
    createdAt: event.occurredAt,
  };
}

function emptyTitle(
  kind: "all" | InteractionPairKind,
  origin: "all" | InteractionOrigin,
  total: number,
): string {
  if (total === 0) {
    return "No contributions recorded yet";
  }

  if (origin === "seeded") {
    return "No demo history in this view";
  }

  if (kind !== "all") {
    return "Nothing in this filter";
  }

  return "No live contributions yet";
}

function emptyBody(
  kind: "all" | InteractionPairKind,
  origin: "all" | InteractionOrigin,
  total: number,
): string {
  if (total === 0) {
    return "When people and agents contribute to a shared objective, those moments will appear here in plain language — not as database event names.";
  }

  if (origin === "seeded") {
    return "Demo history is seeded illustration of past work. Live execution from collaborations and agent runs stays under Live.";
  }

  if (kind !== "all") {
    return "There is recorded activity, but not of this kind. Try All, or open the network’s Shared work view.";
  }

  return "Live execution will appear here after agents and people contribute. Demo history, if present, is labelled separately.";
}

function formatStamp(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}
