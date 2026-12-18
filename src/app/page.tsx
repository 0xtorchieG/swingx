import { Suspense } from "react";
import { OverviewView } from "@/components/overview/OverviewView";
import { PageSkeleton } from "@/components/ui/Skeleton";
import { loadOverview } from "@/lib/org-load";

export default function HomePage() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading organizational overview…" />}>
      <OverviewContent />
    </Suspense>
  );
}

async function OverviewContent() {
  const snapshot = await loadOverview();
  return <OverviewView snapshot={snapshot} />;
}
