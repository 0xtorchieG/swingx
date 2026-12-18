import { Suspense } from "react";
import { NetworkTabs } from "@/components/network/NetworkTabs";
import { SocialGraph } from "@/components/network/SocialGraph";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { loadNetworkExplorer } from "@/lib/org-load";

export default function NetworkPage({
  searchParams,
}: {
  searchParams: Promise<{ person?: string; agent?: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton label="Loading the social graph…" />}>
      <NetworkContent searchParams={searchParams} />
    </Suspense>
  );
}

async function NetworkContent({
  searchParams,
}: {
  searchParams: Promise<{ person?: string; agent?: string }>;
}) {
  const [{ graph, profiles, agents, runsByAgentId }, params] = await Promise.all([
    loadNetworkExplorer(),
    searchParams,
  ]);
  const humanCount = graph.nodes.filter((node) => node.actorType === "human").length;
  const agentCount = graph.nodes.filter((node) => node.actorType === "agent").length;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="People & Network"
        title="The club as a living network"
        description={`${humanCount} people and ${agentCount} AI agents share this organization. Humans keep their ties; agents sit as participants without invented relationships.`}
        actions={<NetworkTabs />}
      />
      <SocialGraph
        key={`${params.person ?? "person"}-${params.agent ?? "agent"}`}
        nodes={graph.nodes}
        edges={graph.edges}
        profiles={profiles}
        agents={agents}
        runsByAgentId={runsByAgentId}
        initialPersonId={params.person ?? null}
        initialAgentId={params.agent ?? null}
      />
    </div>
  );
}
