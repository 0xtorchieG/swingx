import { Suspense } from "react";
import { ActivityView } from "@/components/activity/ActivityView";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { loadActivity } from "@/lib/org-load";
import { INTERACTION_ORIGINS, INTERACTION_PAIR_KINDS } from "@/types/interaction-history";
import type { InteractionOrigin, InteractionPairKind } from "@/types/interaction-history";

export default function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; origin?: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton label="Loading activity…" />}>
      <ActivityContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ActivityContent({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; origin?: string }>;
}) {
  const [{ activities, interactions, agents }, params] = await Promise.all([
    loadActivity(),
    searchParams,
  ]);

  return (
    <ActivityView
      activities={activities}
      interactions={interactions}
      agents={agents}
      kind={parseKind(params.kind)}
      origin={parseOrigin(params.origin)}
    />
  );
}

function parseKind(value: string | undefined): "all" | InteractionPairKind {
  if (value && (INTERACTION_PAIR_KINDS as readonly string[]).includes(value)) {
    return value as InteractionPairKind;
  }

  return "all";
}

function parseOrigin(value: string | undefined): "all" | InteractionOrigin {
  if (value && (INTERACTION_ORIGINS as readonly string[]).includes(value)) {
    return value as InteractionOrigin;
  }

  return "all";
}
