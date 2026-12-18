import { Suspense } from "react";
import { AgentsView } from "@/components/agents/AgentsView";
import { CharacterGallery } from "@/components/agents/CharacterGallery";
import { NetworkTabs } from "@/components/network/NetworkTabs";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageSkeleton } from "@/components/ui/page-skeleton";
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
        title="Meet the agents"
        description="Three collaborators who work with the club. They read what is already known, then recommend and draft. You decide what happens next."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <CharacterGallery />
            <NetworkTabs />
          </div>
        }
      />
      <AgentsView
        agents={agents}
        runsByAgentId={runsByAgentId}
        initialAgentId={params.agent ?? null}
      />
    </div>
  );
}
