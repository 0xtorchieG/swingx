import { Suspense } from "react";
import { OverviewView } from "@/components/overview/OverviewView";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { loadCollaborationHome, loadOrganizationalAgents, loadOverview } from "@/lib/org-load";

export default function HomePage() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading organizational overview…" />}>
      <OverviewContent />
    </Suspense>
  );
}

async function OverviewContent() {
  const [snapshot, { agents }, { collaborations }] = await Promise.all([
    loadOverview(),
    loadOrganizationalAgents(),
    loadCollaborationHome(),
  ]);
  return (
    <OverviewView snapshot={snapshot} agents={agents} collaborations={collaborations} />
  );
}
