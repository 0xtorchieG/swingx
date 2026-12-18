import Link from "next/link";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { isSeededDemoMetadata, isSimulatedMetadata } from "@/services/interaction-history-model";
import type { AgentParticipant, OrganizationalSnapshot } from "@/types/organizational-context";

export function OverviewView({
  snapshot,
  agents,
}: {
  snapshot: OrganizationalSnapshot;
  agents: AgentParticipant[];
}) {
  const { organization, statistics } = snapshot;
  const expertiseCount = snapshot.expertiseDistribution.filter(
    (skill) => skill.kind === "expertise",
  ).length;
  const interestCount = snapshot.expertiseDistribution.filter(
    (skill) => skill.kind === "interest",
  ).length;
  const stats = [
    { label: "People", value: statistics.memberCount },
    { label: "Active", value: statistics.activeMemberCount },
    { label: "Inactive", value: statistics.inactiveMemberCount },
    { label: "Groups", value: statistics.groupCount },
    { label: "Roles", value: statistics.organizationalRoleCount },
    { label: "Expertise", value: expertiseCount },
    { label: "Relationships", value: statistics.activeRelationshipCount },
    { label: "Active goals", value: statistics.activeGoalCount },
  ];

  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        eyebrow="Overview"
        title={organization.name}
        description={
          organization.description ??
          organization.purpose ??
          "A purpose-driven organization."
        }
      />

      {organization.purpose ? (
        <p className="max-w-3xl text-lg leading-8 text-mist">{organization.purpose}</p>
      ) : null}

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="panel rounded-2xl px-4 py-4">
            <dt className="text-[11px] uppercase tracking-[0.18em] text-muted">
              {stat.label}
            </dt>
            <dd className="stat-number mt-2 text-3xl font-semibold text-foam">
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="panel rounded-[28px] p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold tracking-tight">Groups</h2>
            <Link href="/groups" className="text-sm text-teal hover:text-turquoise">
              Explore
            </Link>
          </div>
          <ul className="mt-5 flex flex-col gap-3">
            {snapshot.groups.map((group) => (
              <li key={group.id} className="flex items-start justify-between gap-4">
                <div>
                  <Link
                    href={`/groups/${group.slug}`}
                    className="text-sm font-medium text-foam hover:text-teal"
                  >
                    {group.name}
                  </Link>
                  {group.description ? (
                    <p className="mt-1 text-sm leading-6 text-muted">{group.description}</p>
                  ) : null}
                </div>
                <span className="stat-number text-sm text-mist">{group.memberCount}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel rounded-[28px] p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold tracking-tight">Most connected</h2>
            <Link href="/network" className="text-sm text-teal hover:text-turquoise">
              Open graph
            </Link>
          </div>
          <ul className="mt-5 flex flex-col gap-3">
            {snapshot.socialGraph.highlyConnected.map((entry) => (
              <li key={entry.actor.actorId} className="flex items-center justify-between gap-4">
                {entry.actor.personId ? (
                  <Link
                    href={`/network?person=${entry.actor.personId}`}
                    className="text-sm font-medium text-foam hover:text-teal"
                  >
                    {entry.actor.label}
                  </Link>
                ) : (
                  <span className="text-sm font-medium text-foam">{entry.actor.label}</span>
                )}
                <span className="text-sm text-mist">
                  {entry.connectionCount} ties
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="panel rounded-[28px] p-6">
          <h2 className="text-lg font-semibold tracking-tight">Goals and initiatives</h2>
          {snapshot.goals.length === 0 && snapshot.initiatives.length === 0 ? (
            <div className="mt-5">
              <EmptyState
                title="No goals yet"
                body="When the club sets a shared goal, it will appear here. Nothing is invented to fill this space."
              />
            </div>
          ) : (
            <div className="mt-5 flex flex-col gap-5">
              {snapshot.goals.map((goal) => (
                <article key={goal.id}>
                  <p className="text-xs uppercase tracking-[0.16em] text-muted">
                    {goal.status} · {goal.priority}
                  </p>
                  <h3 className="mt-1 text-base font-medium">{goal.title}</h3>
                  {goal.description ? (
                    <p className="mt-2 text-sm leading-6 text-mist">{goal.description}</p>
                  ) : null}
                </article>
              ))}
              {snapshot.initiatives.map((initiative) => (
                <article key={initiative.id}>
                  <p className="text-xs uppercase tracking-[0.16em] text-muted">
                    Initiative · {initiative.status}
                  </p>
                  <h3 className="mt-1 text-base font-medium">{initiative.title}</h3>
                  {initiative.description ? (
                    <p className="mt-2 text-sm leading-6 text-mist">
                      {initiative.description}
                    </p>
                  ) : null}
                  {/introductory rowing/i.test(initiative.title) ? (
                    <Link
                      href="/collaborate"
                      className="mt-3 inline-block text-sm text-teal hover:text-turquoise"
                    >
                      Open collaboration workspace
                    </Link>
                  ) : null}
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="panel rounded-[28px] p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold tracking-tight">Recent activity</h2>
            <Link href="/activity" className="text-sm text-teal hover:text-turquoise">
              All activity
            </Link>
          </div>
          {snapshot.recentActivities.length === 0 ? (
            <div className="mt-5">
              <EmptyState
                title="The water is still"
                body="No organizational actions have been recorded yet. Activity will appear as people and agents coordinate work."
              />
            </div>
          ) : (
            <ul className="mt-5 flex flex-col gap-3">
              {snapshot.recentActivities.slice(0, 8).map((activity) => (
                <li key={activity.id}>
                  <p className="text-sm text-foam">{activity.summary}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                    <span>
                      {activity.activityType} · {formatStamp(activity.createdAt)}
                    </span>
                    {isSeededDemoMetadata(activity.metadata) ? (
                      <span className="rounded-full border border-line px-2 py-0.5 text-[10px] uppercase tracking-[0.16em] text-sand">
                        Demo history
                      </span>
                    ) : null}
                    {isSimulatedMetadata(activity.metadata) ? (
                      <span className="rounded-full border border-line px-2 py-0.5 text-[10px] uppercase tracking-[0.16em] text-coral">
                        Simulated
                      </span>
                    ) : null}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {agents.length > 0 ? (
        <section className="panel rounded-[28px] p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold tracking-tight">Organizational agents</h2>
            <Link href="/agents" className="text-sm text-teal hover:text-turquoise">
              Ask an agent
            </Link>
          </div>
          <ul className="mt-5 grid gap-4 md:grid-cols-3">
            {agents.map((agent) => (
              <li key={agent.agentId}>
                <Link href={`/network?agent=${agent.agentId}`} className="block">
                  <p className="flex items-center gap-2 text-sm font-medium text-foam hover:text-teal">
                    <span className="size-2 rotate-45 bg-sand" aria-hidden="true" />
                    {agent.name}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-muted">{agent.purpose}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="text-sm text-muted">
        {interestCount} shared interests sit alongside the expertise above. The
        club currently has {statistics.activeInitiativeCount}{" "}
        {statistics.activeInitiativeCount === 1 ? "active initiative" : "active initiatives"}.
      </p>
    </div>
  );
}

function formatStamp(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
  }).format(date);
}
