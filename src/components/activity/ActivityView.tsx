import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import type { ActivityPage } from "@/types/organizational-context";

export function ActivityView({ activities }: { activities: ActivityPage }) {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Activity"
        title="What the organization has done"
        description="Meaningful actions are recorded here as they happen. This is the trace, not a feed of invented events."
      />
      {activities.items.length === 0 ? (
        <EmptyState
          title="No activity recorded yet"
          body="The demo organization has people, groups, skills and relationships. Coordinated work, messages and agent actions will appear here when they exist."
        />
      ) : (
        <ol className="flex flex-col gap-3">
          {activities.items.map((activity) => (
            <li key={activity.id} className="panel rounded-2xl px-5 py-4">
              <p className="text-sm text-foam">{activity.summary}</p>
              <p className="mt-2 text-xs text-muted">
                {activity.activityType}
                {activity.entityType ? ` · ${activity.entityType}` : ""}
                {" · "}
                {formatStamp(activity.createdAt)}
              </p>
            </li>
          ))}
        </ol>
      )}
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
