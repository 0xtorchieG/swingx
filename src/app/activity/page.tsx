import { Suspense } from "react";
import { ActivityView } from "@/components/activity/ActivityView";
import { PageSkeleton } from "@/components/ui/Skeleton";
import { loadActivity } from "@/lib/org-load";

export default function ActivityPage() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading activity…" />}>
      <ActivityContent />
    </Suspense>
  );
}

async function ActivityContent() {
  const activities = await loadActivity();
  return <ActivityView activities={activities} />;
}
