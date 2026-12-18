import { z } from "zod";
import { OrganizationalInputError } from "./errors";
import {
  MEMBERSHIP_STATUSES,
  PARTICIPANT_TYPES,
  SOCIAL_RELATIONSHIP_TYPES,
} from "@/types/organization";
import type { TaskStatus, Weekday } from "@/types/organization";
import { uuidSchema } from "./rows";

const WEEKDAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const satisfies readonly Weekday[];

const TASK_STATUSES = [
  "todo",
  "in_progress",
  "blocked",
  "completed",
  "cancelled",
] as const satisfies readonly TaskStatus[];

const slugSchema = z.string().trim().min(1).max(80);
const limitSchema = z.number().int().min(1).max(100).optional();
const offsetSchema = z.number().int().min(0).optional();

const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/)
  .transform((value) => (value.length === 5 ? `${value}:00` : value));

export const listMembersSchema = z
  .object({
    limit: limitSchema,
    offset: offsetSchema,
    membershipStatus: z.enum(MEMBERSHIP_STATUSES).optional(),
  })
  .strict();

export const searchMembersSchema = z
  .object({
    query: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .refine((value) => !/[%_"\\,()*]/.test(value), {
        message: "Search text contains unsupported characters.",
      }),
    limit: limitSchema,
    offset: offsetSchema,
  })
  .strict();

export const groupFilterSchema = z
  .object({
    groupId: uuidSchema.optional(),
    groupSlug: slugSchema.optional(),
    limit: limitSchema,
    offset: offsetSchema,
  })
  .strict()
  .refine((value) => Boolean(value.groupId) !== Boolean(value.groupSlug), {
    message: "Provide a group id or a group slug.",
  });

export const roleFilterSchema = z
  .object({
    roleId: uuidSchema.optional(),
    roleSlug: slugSchema.optional(),
    limit: limitSchema,
    offset: offsetSchema,
  })
  .strict()
  .refine((value) => Boolean(value.roleId) !== Boolean(value.roleSlug), {
    message: "Provide a role id or a role slug.",
  });

export const skillFilterSchema = z
  .object({
    skillId: uuidSchema.optional(),
    skillSlug: slugSchema.optional(),
    limit: limitSchema,
    offset: offsetSchema,
  })
  .strict()
  .refine((value) => Boolean(value.skillId) !== Boolean(value.skillSlug), {
    message: "Provide a skill id or a skill slug.",
  });

export const groupIdentitySchema = z
  .object({
    groupId: uuidSchema.optional(),
    groupSlug: slugSchema.optional(),
  })
  .strict()
  .refine((value) => Boolean(value.groupId) !== Boolean(value.groupSlug), {
    message: "Provide a group id or a group slug.",
  });

export const mutualConnectionsSchema = z
  .object({
    personId: uuidSchema,
    otherPersonId: uuidSchema,
  })
  .strict()
  .refine((value) => value.personId !== value.otherPersonId, {
    message: "Choose two different people.",
  });

export const subgraphSchema = z
  .object({
    personId: uuidSchema,
    depth: z.number().int().min(1).max(2).optional(),
    maxNodes: z.number().int().min(1).max(50).optional(),
  })
  .strict();

export const highlyConnectedSchema = z
  .object({
    limit: z.number().int().min(1).max(25).optional(),
  })
  .strict();

export const groupBridgeSchema = z
  .object({
    leftGroupId: uuidSchema.optional(),
    leftGroupSlug: slugSchema.optional(),
    rightGroupId: uuidSchema.optional(),
    rightGroupSlug: slugSchema.optional(),
  })
  .strict()
  .refine(
    (value) => Boolean(value.leftGroupId) !== Boolean(value.leftGroupSlug),
    { message: "Provide a left group id or slug." },
  )
  .refine(
    (value) => Boolean(value.rightGroupId) !== Boolean(value.rightGroupSlug),
    { message: "Provide a right group id or slug." },
  );

const availabilityFields = {
  weekday: z.enum(WEEKDAYS),
  startTime: timeSchema.optional(),
  endTime: timeSchema.optional(),
  limit: limitSchema,
  offset: offsetSchema,
};

function availabilityWindowRefine<T extends { startTime?: string; endTime?: string }>(
  value: T,
): boolean {
  return (value.startTime === undefined) === (value.endTime === undefined);
}

export const availabilityQuerySchema = z
  .object(availabilityFields)
  .strict()
  .refine(availabilityWindowRefine, {
    message: "Provide both a start time and an end time.",
  })
  .refine(
    (value) =>
      value.startTime === undefined ||
      value.endTime === undefined ||
      value.startTime < value.endTime,
    { message: "The end time must be after the start time." },
  );

export const eventRequirementSchema = z
  .object({
    ...availabilityFields,
    skillSlug: slugSchema.optional(),
    groupSlug: slugSchema.optional(),
  })
  .strict()
  .refine(availabilityWindowRefine, {
    message: "Provide both a start time and an end time.",
  })
  .refine(
    (value) =>
      value.startTime === undefined ||
      value.endTime === undefined ||
      value.startTime < value.endTime,
    { message: "The end time must be after the start time." },
  );

export const overlapSchema = z
  .object({
    personIds: z.array(uuidSchema).min(2).max(20),
  })
  .strict()
  .refine((value) => new Set(value.personIds).size === value.personIds.length, {
    message: "Person ids must be unique.",
  });

export const openTaskQuerySchema = z
  .object({
    goalId: uuidSchema.optional(),
    initiativeId: uuidSchema.optional(),
    limit: limitSchema,
    offset: offsetSchema,
  })
  .strict();

export const taskQuerySchema = z
  .object({
    statuses: z.array(z.enum(TASK_STATUSES)).min(1).max(5).optional(),
    goalId: uuidSchema.optional(),
    initiativeId: uuidSchema.optional(),
    limit: limitSchema,
    offset: offsetSchema,
  })
  .strict();

export const activityPageSchema = z
  .object({
    limit: limitSchema,
    offset: offsetSchema,
  })
  .strict();

export const activityActorSchema = activityPageSchema
  .extend({
    actorType: z.enum(PARTICIPANT_TYPES),
    actorId: uuidSchema,
  })
  .strict();

export const activityEntitySchema = activityPageSchema
  .extend({
    entityType: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .regex(/^[a-z0-9_]+$/),
    entityId: uuidSchema,
  })
  .strict();

export const interactionEventTypeSchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[a-z][a-z0-9._]*$/);

export const interactionHistorySchema = activityPageSchema
  .extend({
    actorType: z.enum(PARTICIPANT_TYPES).optional(),
    actorId: uuidSchema.optional(),
    eventType: interactionEventTypeSchema.optional(),
    initiativeId: uuidSchema.optional(),
    collaborationId: uuidSchema.optional(),
    seededOnly: z.boolean().optional(),
  })
  .strict();

export const relationshipTypeSchema = z.enum(SOCIAL_RELATIONSHIP_TYPES);

export type ListMembersInput = z.infer<typeof listMembersSchema>;
export type SearchMembersInput = z.infer<typeof searchMembersSchema>;
export type GroupFilterInput = z.infer<typeof groupFilterSchema>;
export type RoleFilterInput = z.infer<typeof roleFilterSchema>;
export type SkillFilterInput = z.infer<typeof skillFilterSchema>;
export type GroupIdentityInput = z.infer<typeof groupIdentitySchema>;
export type MutualConnectionsInput = z.infer<typeof mutualConnectionsSchema>;
export type SubgraphInput = z.infer<typeof subgraphSchema>;
export type HighlyConnectedInput = z.infer<typeof highlyConnectedSchema>;
export type GroupBridgeInput = z.infer<typeof groupBridgeSchema>;
export type AvailabilityQueryInput = z.infer<typeof availabilityQuerySchema>;
export type EventRequirementInput = z.infer<typeof eventRequirementSchema>;
export type OverlapInput = z.infer<typeof overlapSchema>;
export type TaskQueryInput = z.infer<typeof taskQuerySchema>;
export type OpenTaskQueryInput = z.infer<typeof openTaskQuerySchema>;
export type ActivityPageInput = z.infer<typeof activityPageSchema>;
export type ActivityActorInput = z.infer<typeof activityActorSchema>;
export type ActivityEntityInput = z.infer<typeof activityEntitySchema>;
export type InteractionHistoryInput = z.infer<typeof interactionHistorySchema>;

export function pageWindow(
  input: { limit?: number; offset?: number },
  defaultLimit: number,
): { limit: number; offset: number } {
  const limit = input.limit ?? defaultLimit;
  const offset = input.offset ?? 0;

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new OrganizationalInputError(
      "Page limit must be an integer from 1 to 100.",
    );
  }

  if (!Number.isInteger(offset) || offset < 0) {
    throw new OrganizationalInputError(
      "Page offset must be a non-negative integer.",
    );
  }

  return { limit, offset };
}
