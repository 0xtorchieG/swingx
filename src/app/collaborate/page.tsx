import { Suspense } from "react";
import { CollaborateHome } from "@/components/collaboration/CollaborateHome";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { loadCollaborationHome } from "@/lib/org-load";

export const maxDuration = 180;

export default function CollaboratePage() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading collaborations…" />}>
      <CollaborateContent />
    </Suspense>
  );
}

async function CollaborateContent() {
  const { collaborations, agents } = await loadCollaborationHome();

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Collaborate"
        title="Shared organizational workflows"
        description="Three agents contribute to one objective through explicit handoffs. You stay in control of decisions and commitments."
      />
      <CollaborateHome collaborations={collaborations} agents={agents} />
    </div>
  );
}
