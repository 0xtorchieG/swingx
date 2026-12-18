import Link from "next/link";
import { sortByWorkflow } from "@/components/agents/agent-presentation";
import { AgentCharacter } from "@/components/agents/characters/agent-character";
import { resolveAgentCharacter } from "@/components/agents/characters/character-meta";
import { ContributionBeeswarm } from "@/components/charts/contribution-beeswarm";
import { GroupRadar } from "@/components/charts/group-radar";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Separator } from "@/components/ui/separator";
import { StatusBadge } from "@/components/ui/status-badge";
import { isSeededDemoMetadata, isSimulatedMetadata } from "@/services/interaction-history-model";
import type { CollaborationSummary } from "@/types/collaboration";
import type { AgentParticipant, OrganizationalSnapshot } from "@/types/organizational-context";

export function OverviewView({
  snapshot,
  agents,
  collaborations,
}: {
  snapshot: OrganizationalSnapshot;
  agents: AgentParticipant[];
  collaborations: Array<CollaborationSummary & { workflowTitle: string }>;
}) {
  const { organization, statistics } = snapshot;
  const activeGoal = snapshot.goals.find((goal) => goal.status === "active") ?? null;
  const activeInitiative =
    snapshot.initiatives.find((initiative) => initiative.status === "active") ??
    snapshot.initiatives[0] ??
    null;
  const liveCollaboration =
    collaborations.find((item) => item.status === "running" || item.status === "pending") ??
    collaborations[0] ??
    null;
  const directoryComplete = !snapshot.memberDirectory.truncated;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Overview"
        title={organization.name}
        description={
          organization.description ??
          organization.purpose ??
          "A purpose-driven organization."
        }
        actions={
          <Button asChild>
            <Link href="/collaborate">Open collaboration</Link>
          </Button>
        }
      />

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card className="shadow-panel">
          <CardHeader>
            <p className="text-[11px] uppercase tracking-[0.18em] text-teal">Current objective</p>
            <CardTitle className="text-xl">
              {activeGoal?.title ?? activeInitiative?.title ?? "No active objective recorded"}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {organization.purpose ? (
              <p className="text-sm leading-6 text-mist">{organization.purpose}</p>
            ) : null}
            {activeGoal?.description ? (
              <p className="text-sm leading-6 text-foreground">{activeGoal.description}</p>
            ) : null}
            {activeInitiative ? (
              <p className="text-sm text-muted-foreground">
                Initiative · {activeInitiative.title}
                {activeInitiative.status ? ` · ${activeInitiative.status}` : ""}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                No initiative is recorded yet. The club’s goals will appear here when they exist.
              </p>
            )}
            <p className="text-sm text-muted-foreground">
              {statistics.memberCount} people · {agents.length} agents ·{" "}
              {statistics.groupCount} groups · {statistics.activeRelationshipCount} active
              relationships
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-panel">
          <CardHeader>
            <p className="text-[11px] uppercase tracking-[0.18em] text-sand">Collaboration</p>
            <CardTitle className="text-xl">
              {liveCollaboration ? liveCollaboration.workflowTitle : "No shared work yet"}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {liveCollaboration ? (
              <>
                <div className="flex items-center gap-2">
                  <StatusBadge status={liveCollaboration.status} />
                </div>
                <p className="text-sm leading-6 text-mist">{liveCollaboration.objective}</p>
                <Button asChild variant="outline" className="w-fit">
                  <Link href={`/collaborate/${liveCollaboration.id}`}>Continue workspace</Link>
                </Button>
              </>
            ) : (
              <p className="text-sm leading-6 text-muted-foreground">
                When the team takes on an objective together, that work shows up here.
              </p>
            )}
            {agents.length > 0 ? (
              <ul className="flex flex-wrap gap-3">
                {sortByWorkflow(agents).map((agent) => (
                  <li key={agent.agentId}>
                    <Link
                      href={`/agents?agent=${agent.agentId}`}
                      className="flex items-center gap-2 rounded-full border border-border py-1 pr-3 pl-1 text-sm hover:bg-muted"
                    >
                      <AgentCharacter
                        character={resolveAgentCharacter({
                          definitionId: agent.definitionId,
                          name: agent.name,
                        })}
                        size="sm"
                      />
                      {agent.name}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <Card className="overflow-visible! shadow-panel">
          <CardHeader>
            <CardTitle>Group composition</CardTitle>
          </CardHeader>
          <CardContent>
            <GroupRadar
              groups={snapshot.groups}
              members={snapshot.memberDirectory.members}
              directoryComplete={directoryComplete}
            />
          </CardContent>
        </Card>
        <Card className="shadow-panel">
          <CardHeader>
            <CardTitle>Human and agent activity</CardTitle>
          </CardHeader>
          <CardContent>
            <ContributionBeeswarm activities={snapshot.recentActivities} agents={agents} />
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card className="shadow-panel">
          <CardHeader>
            <CardTitle>Groups</CardTitle>
            <CardAction>
              <Button asChild variant="link">
                <Link href="/groups">Explore</Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-3">
              {snapshot.groups.map((group) => (
                <li key={group.id} className="flex items-start justify-between gap-4">
                  <div>
                    <Link
                      href={`/groups/${group.slug}`}
                      className="text-sm font-medium text-foreground hover:text-primary"
                    >
                      {group.name}
                    </Link>
                    {group.description ? (
                      <p className="mt-1 text-sm leading-6 text-muted-foreground">
                        {group.description}
                      </p>
                    ) : null}
                  </div>
                  <span className="stat-number text-sm text-mist">{group.memberCount}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card className="shadow-panel">
          <CardHeader>
            <CardTitle>Most connected</CardTitle>
            <CardAction>
              <Button asChild variant="link">
                <Link href="/network">Open graph</Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-3">
              {snapshot.socialGraph.highlyConnected.map((entry) => (
                <li key={entry.actor.actorId} className="flex items-center justify-between gap-4">
                  {entry.actor.personId ? (
                    <Link
                      href={`/network?person=${entry.actor.personId}`}
                      className="text-sm font-medium text-foreground hover:text-primary"
                    >
                      {entry.actor.label}
                    </Link>
                  ) : (
                    <span className="text-sm font-medium text-foreground">{entry.actor.label}</span>
                  )}
                  <span className="text-sm text-mist">{entry.connectionCount} ties</span>
                </li>
              ))}
            </ul>
            <Separator className="my-4" />
            <p className="text-sm leading-6 text-muted-foreground">
              {snapshot.socialGraph.actorCount} participants in the network, with{" "}
              {statistics.activeRelationshipCount} active relationships. Connection count
              describes ties, not influence.
            </p>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card className="shadow-panel">
          <CardHeader>
            <CardTitle>Goals and initiatives</CardTitle>
          </CardHeader>
          <CardContent>
            {snapshot.goals.length === 0 && snapshot.initiatives.length === 0 ? (
              <EmptyState
                title="No goals yet"
                body="When the club sets a shared goal, it will appear here. Nothing is invented to fill this space."
              />
            ) : (
              <div className="flex flex-col gap-5">
                {snapshot.goals.map((goal) => (
                  <article key={goal.id}>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={goal.status} />
                      <span className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
                        {goal.priority}
                      </span>
                    </div>
                    <h3 className="mt-2 text-base font-medium">{goal.title}</h3>
                    {goal.description ? (
                      <p className="mt-2 text-sm leading-6 text-mist">{goal.description}</p>
                    ) : null}
                  </article>
                ))}
                {snapshot.initiatives.map((initiative) => (
                  <article key={initiative.id}>
                    <StatusBadge status={initiative.status} />
                    <h3 className="mt-2 text-base font-medium">{initiative.title}</h3>
                    {initiative.description ? (
                      <p className="mt-2 text-sm leading-6 text-mist">{initiative.description}</p>
                    ) : null}
                  </article>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="shadow-panel">
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
            <CardAction>
              <Button asChild variant="link">
                <Link href="/activity">All activity</Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {snapshot.recentActivities.length === 0 ? (
              <EmptyState
                title="The water is still"
                body="No organizational actions have been recorded yet. Activity will appear as people and agents coordinate work."
              />
            ) : (
              <ol className="flex flex-col gap-4 border-l border-border pl-4">
                {snapshot.recentActivities.slice(0, 8).map((activity) => (
                  <li key={activity.id}>
                    <p className="text-sm text-foreground">{activity.summary}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span>{formatStamp(activity.createdAt)}</span>
                      {isSeededDemoMetadata(activity.metadata) ? (
                        <span className="rounded-full border border-line px-2 py-0.5 text-[10px] uppercase tracking-[0.16em] text-sand">
                          Demo history
                        </span>
                      ) : (
                        <span className="rounded-full border border-line px-2 py-0.5 text-[10px] uppercase tracking-[0.16em] text-teal">
                          Live
                        </span>
                      )}
                      {isSimulatedMetadata(activity.metadata) ? (
                        <span className="rounded-full border border-line px-2 py-0.5 text-[10px] uppercase tracking-[0.16em] text-coral">
                          Simulated
                        </span>
                      ) : null}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </section>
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
