import { Suspense } from "react";
import { GroupsView } from "@/components/groups/GroupsView";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { loadGroupsExplorer } from "@/lib/org-load";

export default function GroupsPage() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading groups and expertise…" />}>
      <GroupsContent />
    </Suspense>
  );
}

async function GroupsContent() {
  const { groups, skills, members } = await loadGroupsExplorer();

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Groups & Expertise"
        title="Collective capabilities"
        description="Crews, committees and shared skills. An organization is the people who can actually do the work, together."
      />
      <GroupsView groups={groups} skills={skills} members={members} />
    </div>
  );
}
