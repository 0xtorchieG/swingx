import "server-only";

import { z } from "zod";
import type { Weekday } from "@/types/organization";
import type {
  AvailabilityWindow,
  AvailableMember,
  AvailableMemberPage,
  OverlappingAvailability,
  TimeInterval,
} from "@/types/organizational-context";
import {
  availableIntervals,
  isAvailableOnDay,
  sharedIntervals,
  toTimeIntervals,
  WEEKDAYS,
  type TimeWindow,
} from "./availability-windows";
import {
  activeMemberPersonIds,
  personIdsForGroup,
  personIdsForSkill,
  requireGroup,
  requireSkill,
} from "./catalog";
import { getOrganizationContext } from "./context";
import { getServiceClient } from "./db";
import { OrganizationalNotFoundError, parseInput } from "./errors";
import {
  availabilityQuerySchema,
  eventRequirementSchema,
  overlapSchema,
  pageWindow,
  type AvailabilityQueryInput,
  type EventRequirementInput,
  type OverlapInput,
} from "./inputs";
import { getDirectoryEntriesByPersonIds, getMember } from "./member-directory";
import { chunk, dbTimeSchema, queryList, uuidSchema } from "./rows";

const windowSchema = z.object({
  id: uuidSchema,
  person_id: uuidSchema,
  weekday: z.enum(WEEKDAYS),
  start_time: dbTimeSchema,
  end_time: dbTimeSchema,
  is_available: z.boolean(),
  notes: z.string().nullable(),
});

type WindowRow = z.infer<typeof windowSchema>;

function toWindow(row: WindowRow): AvailabilityWindow {
  return {
    id: row.id,
    weekday: row.weekday,
    startTime: row.start_time,
    endTime: row.end_time,
    isAvailable: row.is_available,
    notes: row.notes,
  };
}

function toTimeWindow(row: WindowRow): TimeWindow {
  return {
    weekday: row.weekday,
    startTime: row.start_time,
    endTime: row.end_time,
    isAvailable: row.is_available,
  };
}

async function loadWindowRows(
  personIds: readonly string[],
  weekday?: Weekday,
): Promise<WindowRow[]> {
  if (personIds.length === 0) {
    return [];
  }

  await getOrganizationContext();
  const client = getServiceClient();
  const parts = await Promise.all(
    chunk([...new Set(personIds)], 100).map((ids) => {
      let request = client
        .from("person_availability")
        .select("id, person_id, weekday, start_time, end_time, is_available, notes")
        .in("person_id", ids);

      if (weekday) {
        request = request.eq("weekday", weekday);
      }

      return queryList("Load availability", windowSchema, request);
    }),
  );

  return parts.flat();
}

function groupWindows(rows: readonly WindowRow[]): Map<string, WindowRow[]> {
  const grouped = new Map<string, WindowRow[]>();

  for (const row of rows) {
    const current = grouped.get(row.person_id) ?? [];
    current.push(row);
    grouped.set(row.person_id, current);
  }

  return grouped;
}

function requestedInterval(input: {
  startTime?: string;
  endTime?: string;
}): TimeInterval | undefined {
  if (!input.startTime || !input.endTime) {
    return undefined;
  }

  return { startTime: input.startTime, endTime: input.endTime };
}

async function matchCandidates(
  personIds: readonly string[],
  weekday: Weekday,
  requested: TimeInterval | undefined,
  page: { limit: number; offset: number },
): Promise<AvailableMemberPage> {
  const rows = await loadWindowRows(personIds, weekday);
  const grouped = groupWindows(rows);
  const matched: Array<{ personId: string; availableIntervals: TimeInterval[] }> = [];

  for (const personId of personIds) {
    const windows = (grouped.get(personId) ?? []).map(toTimeWindow);

    if (!isAvailableOnDay(windows, requested)) {
      continue;
    }

    matched.push({
      personId,
      availableIntervals: toTimeIntervals(availableIntervals(windows)),
    });
  }

  const entries = await getDirectoryEntriesByPersonIds(
    matched.map((match) => match.personId),
  );
  const intervals = new Map(
    matched.map((match) => [match.personId, match.availableIntervals]),
  );
  const items: AvailableMember[] = entries.map((member) => ({
    member,
    availableIntervals: intervals.get(member.personId) ?? [],
  }));
  const slice = items.slice(page.offset, page.offset + page.limit);

  return {
    items: slice,
    limit: page.limit,
    offset: page.offset,
    total: items.length,
  };
}

function sortWindows(windows: AvailabilityWindow[]): AvailabilityWindow[] {
  const weekdayOrder = new Map(WEEKDAYS.map((weekday, index) => [weekday, index]));

  return [...windows].sort((left, right) => {
    const day = (weekdayOrder.get(left.weekday) ?? 0) - (weekdayOrder.get(right.weekday) ?? 0);

    if (day !== 0) {
      return day;
    }

    return (left.startTime ?? "").localeCompare(right.startTime ?? "");
  });
}

export async function listAvailabilityByPerson(
  personIds: readonly string[],
): Promise<Record<string, { recorded: boolean; windows: AvailabilityWindow[] }>> {
  const rows = await loadWindowRows(personIds);
  const grouped = groupWindows(rows);
  const result: Record<string, { recorded: boolean; windows: AvailabilityWindow[] }> =
    {};

  for (const personId of personIds) {
    const windows = sortWindows((grouped.get(personId) ?? []).map(toWindow));
    result[personId] = {
      recorded: windows.length > 0,
      windows,
    };
  }

  return result;
}

export async function getMemberAvailability(personId: string): Promise<{
  personId: string;
  recorded: boolean;
  windows: AvailabilityWindow[];
}> {
  const member = await getMember(personId);
  const listed = await listAvailabilityByPerson([member.personId]);
  const availability = listed[member.personId] ?? {
    recorded: false,
    windows: [],
  };

  return {
    personId: member.personId,
    recorded: availability.recorded,
    windows: availability.windows,
  };
}

export async function findMembersAvailable(
  input: AvailabilityQueryInput,
): Promise<AvailableMemberPage> {
  const parsed = parseInput(availabilityQuerySchema, input);
  const page = pageWindow(parsed, 50);
  const personIds = await activeMemberPersonIds();

  return matchCandidates(
    personIds,
    parsed.weekday,
    requestedInterval(parsed),
    page,
  );
}

export async function findOverlappingAvailability(
  input: OverlapInput,
): Promise<OverlappingAvailability> {
  const parsed = parseInput(overlapSchema, input);
  const context = await getOrganizationContext();
  const client = getServiceClient();
  const memberships = await queryList(
    "Load members for availability",
    z.object({ person_id: uuidSchema }),
    client
      .from("organization_members")
      .select("person_id")
      .eq("organization_id", context.organizationId)
      .in("person_id", parsed.personIds),
  );

  if (memberships.length !== parsed.personIds.length) {
    throw new OrganizationalNotFoundError(
      "One or more people are not members of the demo organization.",
    );
  }

  const rows = await loadWindowRows(parsed.personIds);
  const grouped = groupWindows(rows);
  const peopleWithoutRecordedAvailability = parsed.personIds.filter(
    (personId) => (grouped.get(personId) ?? []).length === 0,
  );

  if (peopleWithoutRecordedAvailability.length > 0) {
    return {
      personIds: parsed.personIds,
      overlaps: [],
      peopleWithoutRecordedAvailability,
    };
  }

  const overlaps = WEEKDAYS.flatMap((weekday) =>
    sharedIntervals(
      parsed.personIds.map((personId) => ({
        windows: (grouped.get(personId) ?? [])
          .filter((row) => row.weekday === weekday)
          .map(toTimeWindow),
      })),
    ).map((interval) => ({ weekday, ...interval })),
  );

  return {
    personIds: parsed.personIds,
    overlaps,
    peopleWithoutRecordedAvailability: [],
  };
}

export async function findMembersForEventRequirement(
  input: EventRequirementInput,
): Promise<AvailableMemberPage> {
  const parsed = parseInput(eventRequirementSchema, input);
  const page = pageWindow(parsed, 50);
  let personIds = await activeMemberPersonIds();

  if (parsed.skillSlug) {
    const skill = await requireSkill({ skillSlug: parsed.skillSlug });
    const skilled = new Set(await personIdsForSkill(skill.id));
    personIds = personIds.filter((personId) => skilled.has(personId));
  }

  if (parsed.groupSlug) {
    const group = await requireGroup({ groupSlug: parsed.groupSlug });
    const grouped = new Set(await personIdsForGroup(group.id));
    personIds = personIds.filter((personId) => grouped.has(personId));
  }

  return matchCandidates(
    personIds,
    parsed.weekday,
    requestedInterval(parsed),
    page,
  );
}
