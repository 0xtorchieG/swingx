import { ContributionBeeswarm } from "@/components/charts/contribution-beeswarm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/PageHeader";
import type { ActivityPage, AgentParticipant } from "@/types/organizational-context";

export function ActivityView({
  activities,
  agents,
}: {
  activities: ActivityPage;
  agents: AgentParticipant[];
}) {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Activity"
        title="What the organization has done"
        description="Meaningful actions are recorded here as they happen. This is the trace, not a feed of invented events."
      />
      <Card className="shadow-panel">
        <CardHeader>
          <CardTitle>Contribution swarm</CardTitle>
        </CardHeader>
        <CardContent>
          <ContributionBeeswarm activities={activities.items} agents={agents} />
        </CardContent>
      </Card>
      {activities.items.length > 0 ? (
        <ol className="flex flex-col gap-3">
          {activities.items.map((activity) => (
            <li key={activity.id} className="panel rounded-2xl px-5 py-4">
              <p className="text-sm text-foreground">{activity.summary}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                {activity.actorType} · {activity.activityType}
                {activity.entityType ? ` · ${activity.entityType}` : ""}
                {" · "}
                {formatStamp(activity.createdAt)}
              </p>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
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
