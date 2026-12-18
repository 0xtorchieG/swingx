import { Suspense } from "react";
import { ActivityView } from "@/components/activity/ActivityView";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { loadActivity, loadOrganizationalAgents } from "@/lib/org-load";

export default function ActivityPage() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading activity…" />}>
      <ActivityContent />
    </Suspense>
  );
}

async function ActivityContent() {
  const [activities, { agents }] = await Promise.all([
    loadActivity(),
    loadOrganizationalAgents(),
  ]);
  return <ActivityView activities={activities} agents={agents} />;
}
