import { Suspense } from "react";
import { OverviewView } from "@/components/overview/OverviewView";
import { PageSkeleton } from "@/components/ui/Skeleton";
import { loadOrganizationalAgents, loadOverview } from "@/lib/org-load";

export default function HomePage() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading organizational overview…" />}>
      <OverviewContent />
    </Suspense>
  );
}

async function OverviewContent() {
  const [snapshot, { agents }] = await Promise.all([
    loadOverview(),
    loadOrganizationalAgents(),
  ]);
  return <OverviewView snapshot={snapshot} agents={agents} />;
}
