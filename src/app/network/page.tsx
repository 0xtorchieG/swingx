import { Suspense } from "react";
import { InteractionGraph } from "@/components/network/InteractionGraph";
import { NetworkModeTabs, type NetworkView } from "@/components/network/NetworkModeTabs";
import { NetworkTabs } from "@/components/network/NetworkTabs";
import { SocialGraph } from "@/components/network/SocialGraph";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { loadNetworkExplorer, loadNetworkInteractions } from "@/lib/org-load";
import { INTERACTION_PAIR_KINDS, type InteractionPairKind } from "@/types/interaction-history";

export default function NetworkPage({
  searchParams,
}: {
  searchParams: Promise<{
    person?: string;
    agent?: string;
    view?: string;
    kind?: string;
    connection?: string;
  }>;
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
  searchParams: Promise<{
    person?: string;
    agent?: string;
    view?: string;
    kind?: string;
    connection?: string;
  }>;
}) {
  const [explorer, params] = await Promise.all([loadNetworkExplorer(), searchParams]);
  const { graph, profiles, agents, runsByAgentId } = explorer;
  const view = parseView(params.view);
  const kind = parseKind(params.kind);
  const interactions =
    view === "interactions"
      ? await loadNetworkInteractions({ profiles, agents })
      : { events: [], connections: [] };
  const humanCount = graph.nodes.filter((node) => node.actorType === "human").length;
  const agentCount = graph.nodes.filter((node) => node.actorType === "agent").length;
  const relationships = view === "relationships";

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="People & Network"
        title="The club as a living network"
        description={
          relationships
            ? `${humanCount} people and ${agentCount} AI agents share this organization. Humans keep their ties; agents sit as participants without invented relationships.`
            : "Shared work shows how people and agents have actually contributed. These connections come from recorded events, not from lasting social ties."
        }
        actions={<NetworkTabs />}
      />
      <NetworkModeTabs
        view={view}
        personId={params.person ?? null}
        agentId={params.agent ?? null}
      />
      {relationships ? (
        <SocialGraph
          key={`relationships-${params.person ?? "person"}-${params.agent ?? "agent"}`}
          nodes={graph.nodes}
          edges={graph.edges}
          profiles={profiles}
          agents={agents}
          runsByAgentId={runsByAgentId}
          initialPersonId={params.person ?? null}
          initialAgentId={params.agent ?? null}
        />
      ) : (
        <InteractionGraph
          key={`interactions-${kind}-${params.person ?? "person"}-${params.agent ?? "agent"}-${params.connection ?? "connection"}`}
          nodes={graph.nodes}
          history={interactions}
          profiles={profiles}
          agents={agents}
          kind={kind}
          initialPersonId={params.person ?? null}
          initialAgentId={params.agent ?? null}
          initialConnectionId={params.connection ?? null}
        />
      )}
    </div>
  );
}

function parseView(value: string | undefined): NetworkView {
  return value === "interactions" ? "interactions" : "relationships";
}

function parseKind(value: string | undefined): InteractionPairKind | "all" {
  if (value && (INTERACTION_PAIR_KINDS as readonly string[]).includes(value)) {
    return value as InteractionPairKind;
  }

  return "all";
}
