import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PersonDetail } from "@/components/people/PersonDetail";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { loadPerson } from "@/lib/org-load";
import { OrganizationalInputError, OrganizationalNotFoundError } from "@/services";

export default function PersonPage({
  params,
}: {
  params: Promise<{ personId: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton label="Loading person…" />}>
      <PersonContent params={params} />
    </Suspense>
  );
}

async function PersonContent({
  params,
}: {
  params: Promise<{ personId: string }>;
}) {
  const { personId } = await params;
  let profile;

  try {
    profile = await loadPerson(personId);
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
    <div className="mx-auto max-w-xl">
      <PersonDetail
        profile={profile}
        graphHref={`/network?person=${profile.member.personId}`}
      />
    </div>
  );
}
