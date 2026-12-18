import { Suspense } from "react";
import { NetworkTabs } from "@/components/network/NetworkTabs";
import { PeopleDirectory } from "@/components/people/PeopleDirectory";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { loadNetworkExplorer } from "@/lib/org-load";

export default function PeoplePage({
  searchParams,
}: {
  searchParams: Promise<{ person?: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton label="Loading the people directory…" />}>
      <PeopleContent searchParams={searchParams} />
    </Suspense>
  );
}

async function PeopleContent({
  searchParams,
}: {
  searchParams: Promise<{ person?: string }>;
}) {
  const [{ profiles, groups, roles, skills }, params] = await Promise.all([
    loadNetworkExplorer(),
    searchParams,
  ]);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="People & Network"
        title="People directory"
        description="Search and filter the club by group, role and expertise. Open anyone to see their place in the network."
        actions={<NetworkTabs />}
      />
      <PeopleDirectory
        profiles={profiles}
        groups={groups}
        roles={roles}
        skills={skills}
        initialPersonId={params.person ?? null}
      />
    </div>
  );
}
