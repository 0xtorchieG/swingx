import "server-only";

import { z } from "zod";
import type { ActivityPage, ActivityRecord } from "@/types/organizational-context";
import { getOrganizationContext } from "./context";
import { getServiceClient } from "./db";
import { failQuery, parseInput } from "./errors";
import {
  activityActorSchema,
  activityEntitySchema,
  activityPageSchema,
  pageWindow,
  type ActivityActorInput,
  type ActivityEntityInput,
  type ActivityPageInput,
} from "./inputs";
import { getMember } from "./member-directory";
import { readRows, uuidSchema } from "./rows";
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

function toActivity(row: z.infer<typeof activitySchema>): ActivityRecord {
  return {
    id: row.id,
    actorType: row.actor_type,
    actorId: row.actor_id,
    activityType: row.activity_type,
    summary: row.summary,
    entityType: row.entity_type,
    entityId: row.entity_id,
    metadata: row.metadata,
    createdAt: row.created_at,
  };
}

async function loadActivityPage(
  operation: string,
  filters: {
    actorType?: "human" | "agent";
    actorId?: string;
    entityType?: string;
    entityId?: string;
    or?: string;
  },
  page: { limit: number; offset: number },
): Promise<ActivityPage> {
  const context = await getOrganizationContext();
  let request = getServiceClient()
    .from("activities")
    .select(ACTIVITY_COLUMNS, { count: "exact" })
    .eq("organization_id", context.organizationId);

  if (filters.actorType) {
    request = request.eq("actor_type", filters.actorType);
  }

  if (filters.actorId) {
    request = request.eq("actor_id", filters.actorId);
  }

  if (filters.entityType) {
    request = request.eq("entity_type", filters.entityType);
  }

  if (filters.entityId) {
    request = request.eq("entity_id", filters.entityId);
  }

  if (filters.or) {
    request = request.or(filters.or);
  }

  const { data, error, count } = await request
    .order("created_at", { ascending: false })
    .range(page.offset, page.offset + page.limit - 1);

  if (error || count === null) {
    failQuery(error, operation);
  }

  return {
    items: readRows(operation, activitySchema, data ?? []).map(toActivity),
    limit: page.limit,
    offset: page.offset,
    total: count,
  };
}

export async function listRecentActivities(
  input?: ActivityPageInput,
): Promise<ActivityPage> {
  const parsed = parseInput(activityPageSchema, input ?? {});
  return loadActivityPage("Load recent activities", {}, pageWindow(parsed, 20));
}

export async function listActivitiesByActor(
  input: ActivityActorInput,
): Promise<ActivityPage> {
  const parsed = parseInput(activityActorSchema, input);
  return loadActivityPage(
    "Load activities for actor",
    { actorType: parsed.actorType, actorId: parsed.actorId },
    pageWindow(parsed, 20),
  );
}

export async function listActivitiesByEntity(
  input: ActivityEntityInput,
): Promise<ActivityPage> {
  const parsed = parseInput(activityEntitySchema, input);
  return loadActivityPage(
    "Load activities for entity",
    { entityType: parsed.entityType, entityId: parsed.entityId },
    pageWindow(parsed, 20),
  );
}

export async function listActivitiesForPerson(
  personId: string,
  input?: ActivityPageInput,
): Promise<ActivityPage> {
  const member = await getMember(parseInput(uuidSchema, personId));
  const parsed = parseInput(activityPageSchema, input ?? {});

  return loadActivityPage(
    "Load activities for member",
    {
      or: `and(actor_type.eq.human,actor_id.eq.${member.personId}),entity_id.eq.${member.personId}`,
    },
    pageWindow(parsed, 20),
  );
}

export async function listActivitiesForInitiative(
  initiativeId: string,
  input?: ActivityPageInput,
): Promise<ActivityPage> {
  const id = parseInput(uuidSchema, initiativeId);
  await assertInitiativeExists(id);
  const parsed = parseInput(activityPageSchema, input ?? {});

  return listActivitiesByEntity({
    entityType: "initiative",
    entityId: id,
    limit: parsed.limit,
    offset: parsed.offset,
  });
}
