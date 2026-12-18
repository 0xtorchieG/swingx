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
        title="Bring your team together around a goal."
        description="People and AI agents work together, combining their capabilities to turn shared objectives into action."
      />
      <CollaborateHome collaborations={collaborations} agents={agents} />
    </div>
  );
}
