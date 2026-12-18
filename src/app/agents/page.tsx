import { Suspense } from "react";
import { AgentsView } from "@/components/agents/AgentsView";
import { NetworkTabs } from "@/components/network/NetworkTabs";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageSkeleton } from "@/components/ui/Skeleton";
import { loadOrganizationalAgents } from "@/lib/org-load";

export default function AgentsPage({
  searchParams,
}: {
  searchParams: Promise<{ agent?: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton label="Loading organizational agents…" />}>
      <AgentsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AgentsContent({
  searchParams,
}: {
  searchParams: Promise<{ agent?: string }>;
}) {
  const [{ agents, runsByAgentId }, params] = await Promise.all([
    loadOrganizationalAgents(),
    searchParams,
  ]);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Agents"
        title="Organizational participants"
        description="Three AI agents share the same organization as the fifty human members. They read context, recommend, and draft. They do not send messages or assign people."
        actions={<NetworkTabs />}
      />
      <AgentsView
        agents={agents}
        runsByAgentId={runsByAgentId}
        initialAgentId={params.agent ?? null}
      />
    </div>
  );
}
