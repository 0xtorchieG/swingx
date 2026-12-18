import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import type { InteractionHistoryPage } from "@/types/organizational-context";

export function ActivityView({ activities }: { activities: InteractionHistoryPage }) {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Activity"
        title="What the organization has done"
        description="Meaningful actions are recorded here as they happen. Seeded demo history is marked so it is not confused with live work."
      />
      {activities.items.length === 0 ? (
        <EmptyState
          title="No activity recorded yet"
          body="The demo organization has people, groups, skills and relationships. Coordinated work, messages and agent actions will appear here when they exist."
        />
      ) : (
        <ol className="flex flex-col gap-3">
          {activities.items.map((event) => (
            <li key={event.id} className="panel rounded-2xl px-5 py-4">
              <p className="text-sm text-foam">{event.description}</p>
              <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
                <span>{event.eventType}</span>
                {event.initiativeId ? <span>· initiative</span> : null}
                {event.collaborationId && !event.initiativeId ? (
                  <span>· collaboration</span>
                ) : null}
                <span>· {formatStamp(event.occurredAt)}</span>
                {event.isSeededDemoHistory ? (
                  <span className="rounded-full border border-line px-2 py-0.5 text-[10px] uppercase tracking-[0.16em] text-sand">
                    Demo history
                  </span>
                ) : null}
                {event.isSimulated ? (
                  <span className="rounded-full border border-line px-2 py-0.5 text-[10px] uppercase tracking-[0.16em] text-coral">
                    Simulated
                  </span>
                ) : null}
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
