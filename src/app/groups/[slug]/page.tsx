import { Suspense } from "react";
import { notFound } from "next/navigation";
import { GroupDetailView } from "@/components/groups/GroupDetailView";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { loadGroupExplorer } from "@/lib/org-load";
import { OrganizationalInputError, OrganizationalNotFoundError } from "@/services";

export default function GroupPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton label="Loading group…" />}>
      <GroupContent params={params} />
    </Suspense>
  );
}

async function GroupContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let data;

  try {
    data = await loadGroupExplorer(slug);
  } catch (error) {
    if (
      error instanceof OrganizationalNotFoundError ||
      error instanceof OrganizationalInputError
    ) {
      notFound();
    }

    throw error;
  }

  return (
    <GroupDetailView
      group={data.group}
      members={data.members}
      expertise={data.expertise}
    />
  );
}
