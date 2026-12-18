import "server-only";

import { z } from "zod";
import type {
  InteractionEvent,
  InteractionHistoryPage,
} from "@/types/organizational-context";
import { getOrganizationContext } from "./context";
import { getServiceClient } from "./db";
import { failQuery, parseInput } from "./errors";
import {
  interactionHistorySchema,
  pageWindow,
  type InteractionHistoryInput,
} from "./inputs";
import { toInteractionEvent } from "./interaction-history-model";
import { getMember } from "./member-directory";
import { readRows, uuidSchema } from "./rows";
import { getOrganizationalAgent } from "./agents";
import { requireCollaboration } from "./collaborations";
import { assertInitiativeExists } from "./work";

const ACTIVITY_COLUMNS =
  "id, actor_type, actor_id, activity_type, summary, entity_type, entity_id, metadata, created_at";

const activitySchema = z.object({
  id: uuidSchema,
  actor_type: z.enum(["human", "agent"]),
  actor_id: uuidSchema.nullable(),
  activity_type: z.string(),
  summary: z.string(),
  entity_type: z.string().nullable(),
  entity_id: uuidSchema.nullable(),
  metadata: z.record(z.string(), z.unknown()),
  created_at: z.string(),
});

function toEvent(row: z.infer<typeof activitySchema>): InteractionEvent {
  return toInteractionEvent({
    id: row.id,
    actorType: row.actor_type,
    actorId: row.actor_id,
    activityType: row.activity_type,
    summary: row.summary,
    entityType: row.entity_type,
    entityId: row.entity_id,
    metadata: row.metadata,
    createdAt: row.created_at,
  });
}

function addAlternatives(groups: string[][], options: string[]): string[][] {
  if (groups.length === 0) {
    return options.map((option) => [option]);
  }

  return groups.flatMap((group) => options.map((option) => [...group, option]));
}

function buildHistoryOrFilter(input: {
  actorType?: "human" | "agent";
  actorId?: string;
  initiativeId?: string;
  collaborationId?: string;
}): string | null {
  let groups: string[][] = [];

  if (input.actorId && input.actorType) {
    groups = addAlternatives(groups, [
      `and(actor_type.eq.${input.actorType},actor_id.eq.${input.actorId})`,
      `and(metadata->>targetActorType.eq.${input.actorType},metadata->>targetActorId.eq.${input.actorId})`,
    ]);
  } else if (input.actorId) {
    groups = addAlternatives(groups, [
      `actor_id.eq.${input.actorId}`,
      `metadata->>targetActorId.eq.${input.actorId}`,
    ]);
  } else if (input.actorType) {
    groups = addAlternatives(groups, [
      `actor_type.eq.${input.actorType}`,
      `metadata->>targetActorType.eq.${input.actorType}`,
    ]);
  }

  if (input.initiativeId) {
    groups = addAlternatives(groups, [
      `and(entity_type.eq.initiative,entity_id.eq.${input.initiativeId})`,
      `metadata->>initiativeId.eq.${input.initiativeId}`,
    ]);
  }

  if (input.collaborationId) {
    groups = addAlternatives(groups, [
      `and(entity_type.eq.collaboration,entity_id.eq.${input.collaborationId})`,
      `metadata->>collaborationId.eq.${input.collaborationId}`,
    ]);
  }

  if (groups.length === 0) {
    return null;
  }

  return groups
    .map((group) => (group.length === 1 ? group[0] : `and(${group.join(",")})`))
    .join(",");
}

async function assertOptionalActor(input: {
  actorType?: "human" | "agent";
  actorId?: string;
}): Promise<void> {
  if (!input.actorId || !input.actorType) {
    return;
  }

  if (input.actorType === "human") {
    await getMember(input.actorId);
    return;
  }

  await getOrganizationalAgent(input.actorId);
}

export async function listInteractionHistory(
  input?: InteractionHistoryInput,
): Promise<InteractionHistoryPage> {
  const parsed = parseInput(interactionHistorySchema, input ?? {});
  const page = pageWindow(parsed, 50);

  if (parsed.initiativeId) {
    await assertInitiativeExists(parsed.initiativeId);
  }

  if (parsed.collaborationId) {
    await requireCollaboration(parsed.collaborationId);
  }

  await assertOptionalActor({
    actorType: parsed.actorType,
    actorId: parsed.actorId,
  });

  const context = await getOrganizationContext();
  let request = getServiceClient()
    .from("activities")
    .select(ACTIVITY_COLUMNS, { count: "exact" })
    .eq("organization_id", context.organizationId);

  if (parsed.eventType) {
    request = request.eq("activity_type", parsed.eventType);
  }

  if (parsed.seededOnly) {
    request = request.contains("metadata", { seeded: true });
  }

  const orExpression = buildHistoryOrFilter(parsed);
  if (orExpression) {
    request = request.or(orExpression);
  }

  const { data, error, count } = await request
    .order("created_at", { ascending: false })
    .range(page.offset, page.offset + page.limit - 1);

  if (error || count === null) {
    failQuery(error, "Load interaction history");
  }

  return {
    items: readRows("Load interaction history", activitySchema, data ?? []).map(
      toEvent,
    ),
    limit: page.limit,
    offset: page.offset,
    total: count,
  };
}

export async function listInteractionHistoryForActor(input: {
  actorType: "human" | "agent";
  actorId: string;
  eventType?: string;
  limit?: number;
  offset?: number;
}): Promise<InteractionHistoryPage> {
  return listInteractionHistory(input);
}

export async function listInteractionHistoryForInitiative(
  initiativeId: string,
  input?: Omit<InteractionHistoryInput, "initiativeId">,
): Promise<InteractionHistoryPage> {
  return listInteractionHistory({
    ...(input ?? {}),
    initiativeId: parseInput(uuidSchema, initiativeId),
  });
}
