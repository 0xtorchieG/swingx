import { Suspense } from "react";
import { NetworkTabs } from "@/components/network/NetworkTabs";
import { SocialGraph } from "@/components/network/SocialGraph";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageSkeleton } from "@/components/ui/Skeleton";
import { loadNetworkExplorer } from "@/lib/org-load";

export default function NetworkPage({
  searchParams,
}: {
  searchParams: Promise<{ person?: string }>;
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
  searchParams: Promise<{ person?: string }>;
}) {
  const [{ graph, profiles }, params] = await Promise.all([
    loadNetworkExplorer(),
    searchParams,
  ]);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="People & Network"
        title="The club as a living network"
        description="Fifty people, connected by coaching, boat mates, training and collaboration. Select anyone to see how they belong."
        actions={<NetworkTabs />}
      />
      <SocialGraph
        key={params.person ?? "network"}
        nodes={graph.nodes}
        edges={graph.edges}
        profiles={profiles}
        initialPersonId={params.person ?? null}
      />
    </div>
  );
}
