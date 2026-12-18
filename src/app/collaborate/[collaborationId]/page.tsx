import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CollaborationWorkspace } from "@/components/collaboration/CollaborationWorkspace";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageSkeleton } from "@/components/ui/Skeleton";
import { loadCollaborationWorkspace } from "@/lib/org-load";
import { OrganizationalInputError, OrganizationalNotFoundError } from "@/services";

export const maxDuration = 180;

export default function CollaborationDetailPage({
  params,
}: {
  params: Promise<{ collaborationId: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton label="Loading collaboration workspace…" />}>
      <CollaborationContent params={params} />
    </Suspense>
  );
}

async function CollaborationContent({
  params,
}: {
  params: Promise<{ collaborationId: string }>;
}) {
  const { collaborationId } = await params;
  let view;

  try {
    view = await loadCollaborationWorkspace(collaborationId);
  } catch (error) {
    if (
      error instanceof OrganizationalNotFoundError ||
      error instanceof OrganizationalInputError
    ) {
      notFound();
    }

    throw error;
  }

  if (!view) {
    notFound();
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Collaborate"
        title={view.workflowTitle}
        description={view.workflowDescription}
        actions={
          <Link
            href="/collaborate"
            className="rounded-full border border-line px-4 py-2 text-sm text-mist hover:text-foam"
          >
            All collaborations
          </Link>
        }
      />
      <CollaborationWorkspace view={view} />
    </div>
  );
}
