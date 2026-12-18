import "server-only";

import { z } from "zod";
import { MEMBERSHIP_STATUSES, ORGANIZATION_ROLES } from "@/types/organization";
import type {
  GroupRef,
  MemberDirectoryEntry,
  MemberPage,
  RoleRef,
} from "@/types/organizational-context";
import {
  personIdsForGroup,
  personIdsForRole,
  personIdsForSkill,
  requireGroup,
  requireRole,
  requireSkill,
} from "./catalog";
import { getOrganizationContext } from "./context";
import { getServiceClient, type ServiceClient } from "./db";
import {
  failQuery,
  OrganizationalInputError,
  OrganizationalNotFoundError,
  parseInput,
} from "./errors";
import {
  groupFilterSchema,
  listMembersSchema,
  pageWindow,
  roleFilterSchema,
  searchMembersSchema,
  skillFilterSchema,
  type GroupFilterInput,
  type ListMembersInput,
  type RoleFilterInput,
  type SearchMembersInput,
  type SkillFilterInput,
} from "./inputs";
import { chunk, embedded, readRows, uuidSchema } from "./rows";

const MEMBER_SELECT = `
  id,
  role,
  membership_status,
  person_id,
  people!inner (
    id,
    display_name,
    first_name,
    last_name,
    is_demo
  )
`;

const membershipSchema = z.object({
  id: uuidSchema,
  role: z.enum(ORGANIZATION_ROLES),
  membership_status: z.enum(MEMBERSHIP_STATUSES),
  person_id: uuidSchema,
  people: embedded(
    z.object({
      id: uuidSchema,
      display_name: z.string(),
      first_name: z.string(),
      last_name: z.string(),
      is_demo: z.boolean(),
    }),
  ),
});

type MembershipRow = z.infer<typeof membershipSchema>;

const roleAssignmentSchema = z.object({
  person_id: uuidSchema,
  organizational_roles: embedded(
    z.object({
      id: uuidSchema,
      name: z.string(),
      slug: z.string(),
    }),
  ),
});

const groupMembershipSchema = z.object({
  person_id: uuidSchema,
  groups: embedded(
    z.object({
      id: uuidSchema,
      name: z.string(),
      slug: z.string(),
    }),
  ),
});

const actorSchema = z.object({
  id: uuidSchema,
  person_id: uuidSchema,
});

function emptyPage(limit: number, offset: number): MemberPage {
  return { items: [], limit, offset, total: 0 };
}

function nameOrFilter(query: string): string {
  const quoted = `"%${query}%"`;
  return [
    `display_name.ilike.${quoted}`,
    `first_name.ilike.${quoted}`,
    `last_name.ilike.${quoted}`,
  ].join(",");
}

async function loadRelated(
  client: ServiceClient,
  organizationId: string,
  personIds: readonly string[],
): Promise<{
  roles: Map<string, RoleRef[]>;
  groups: Map<string, GroupRef[]>;
  actors: Map<string, string>;
}> {
  const roles = new Map<string, RoleRef[]>();
  const groups = new Map<string, GroupRef[]>();
  const actors = new Map<string, string>();

  if (personIds.length === 0) {
    return { roles, groups, actors };
  }

  const parts = await Promise.all(
    chunk(personIds, 100).map(async (ids) => {
      const [roleRows, groupRows, actorRows] = await Promise.all([
        client
          .from("organizational_role_assignments")
          .select("person_id, organizational_roles (id, name, slug)")
          .eq("organization_id", organizationId)
          .in("person_id", ids),
        client
          .from("group_memberships")
          .select("person_id, groups (id, name, slug)")
          .eq("organization_id", organizationId)
          .in("person_id", ids),
        client
          .from("actors")
          .select("id, person_id")
          .eq("organization_id", organizationId)
          .eq("actor_type", "human")
          .in("person_id", ids),
      ]);

      if (roleRows.error) {
        failQuery(roleRows.error, "Load member roles");
      }
      if (groupRows.error) {
        failQuery(groupRows.error, "Load member groups");
      }
      if (actorRows.error) {
        failQuery(actorRows.error, "Load member actors");
      }

      return {
        roles: readRows("Load member roles", roleAssignmentSchema, roleRows.data),
        groups: readRows(
          "Load member groups",
          groupMembershipSchema,
          groupRows.data,
        ),
        actors: readRows("Load member actors", actorSchema, actorRows.data),
      };
    }),
  );

  for (const part of parts) {
    for (const row of part.roles) {
      const current = roles.get(row.person_id) ?? [];
      current.push(row.organizational_roles);
      roles.set(row.person_id, current);
    }

    for (const row of part.groups) {
      const current = groups.get(row.person_id) ?? [];
      current.push(row.groups);
      groups.set(row.person_id, current);
    }

    for (const row of part.actors) {
      if (!actors.has(row.person_id)) {
        actors.set(row.person_id, row.id);
      }
    }
  }

  for (const list of roles.values()) {
    list.sort((left, right) => left.name.localeCompare(right.name));
  }

  for (const list of groups.values()) {
    list.sort((left, right) => left.name.localeCompare(right.name));
  }

  return { roles, groups, actors };
}

function toEntry(
  row: MembershipRow,
  related: {
    roles: Map<string, RoleRef[]>;
    groups: Map<string, GroupRef[]>;
    actors: Map<string, string>;
  },
): MemberDirectoryEntry {
  return {
    personId: row.people.id,
    membershipId: row.id,
    actorId: related.actors.get(row.people.id) ?? null,
    displayName: row.people.display_name,
    firstName: row.people.first_name,
    lastName: row.people.last_name,
    isDemo: row.people.is_demo,
    systemRole: row.role,
    membershipStatus: row.membership_status,
    organizationalRoles: related.roles.get(row.people.id) ?? [],
    groups: related.groups.get(row.people.id) ?? [],
  };
}

async function assemble(
  client: ServiceClient,
  organizationId: string,
  rows: MembershipRow[],
): Promise<MemberDirectoryEntry[]> {
  const related = await loadRelated(
    client,
    organizationId,
    rows.map((row) => row.people.id),
  );

  return rows.map((row) => toEntry(row, related));
}

export async function listAllOrganizationMembers(): Promise<MemberDirectoryEntry[]> {
  const first = await listOrganizationMembers({ limit: 100, offset: 0 });

  if (first.total <= first.items.length) {
    return first.items;
  }

  const pages = [first.items];

  for (let offset = 100; offset < first.total; offset += 100) {
    const next = await listOrganizationMembers({ limit: 100, offset });
    pages.push(next.items);
  }

  return pages.flat();
}

export async function listOrganizationMembers(
  input?: ListMembersInput,
): Promise<MemberPage> {
  const parsed = parseInput(listMembersSchema, input ?? {});
  const page = pageWindow(parsed, 50);
  const context = await getOrganizationContext();
  const client = getServiceClient();
  let request = client
    .from("organization_members")
    .select(MEMBER_SELECT, { count: "exact" })
    .eq("organization_id", context.organizationId);

  if (parsed.membershipStatus) {
    request = request.eq("membership_status", parsed.membershipStatus);
  }

  const { data, error, count } = await request
    .order("display_name", { referencedTable: "people", ascending: true })
    .order("id", { ascending: true })
    .range(page.offset, page.offset + page.limit - 1);

  if (error || count === null) {
    failQuery(error, "Load members");
  }

  const rows = readRows("Load members", membershipSchema, data ?? []);
  const items = await assemble(client, context.organizationId, rows);

  return { items, limit: page.limit, offset: page.offset, total: count };
}

export async function listMembersByPersonIds(
  personIds: readonly string[],
  input?: { limit?: number; offset?: number },
): Promise<MemberPage> {
  const page = pageWindow(input ?? {}, 50);

  if (personIds.length === 0) {
    return emptyPage(page.limit, page.offset);
  }

  const context = await getOrganizationContext();
  const client = getServiceClient();
  const uniqueIds = [...new Set(personIds)];
  const parts = await Promise.all(
    chunk(uniqueIds, 100).map(async (ids) => {
      const { data, error } = await client
        .from("organization_members")
        .select(MEMBER_SELECT)
        .eq("organization_id", context.organizationId)
        .in("person_id", ids);

      if (error) {
        failQuery(error, "Load members");
      }

      return readRows("Load members", membershipSchema, data ?? []);
    }),
  );
  const rows = parts
    .flat()
    .sort((left, right) =>
      left.people.display_name.localeCompare(right.people.display_name),
    );
  const pageRows = rows.slice(page.offset, page.offset + page.limit);
  const items = await assemble(client, context.organizationId, pageRows);

  return {
    items,
    limit: page.limit,
    offset: page.offset,
    total: rows.length,
  };
}

export async function getDirectoryEntriesByPersonIds(
  personIds: readonly string[],
): Promise<MemberDirectoryEntry[]> {
  const page = await listMembersByPersonIds(personIds, {
    limit: 100,
    offset: 0,
  });

  if (page.total <= 100) {
    return page.items;
  }

  const pages = [page.items];

  for (let offset = 100; offset < page.total; offset += 100) {
    const next = await listMembersByPersonIds(personIds, { limit: 100, offset });
    pages.push(next.items);
  }

  return pages.flat();
}

export async function getMember(personId: string): Promise<MemberDirectoryEntry> {
  const id = parseInput(uuidSchema, personId);
  const context = await getOrganizationContext();
  const client = getServiceClient();
  const { data, error } = await client
    .from("organization_members")
    .select(MEMBER_SELECT)
    .eq("organization_id", context.organizationId)
    .eq("person_id", id)
    .maybeSingle();

  if (error) {
    failQuery(error, "Load member");
  }

  if (!data) {
    throw new OrganizationalNotFoundError(
      "Member was not found in the demo organization.",
    );
  }

  const row = readRows("Load member", membershipSchema, [data])[0];

  if (!row) {
    throw new OrganizationalNotFoundError(
      "Member was not found in the demo organization.",
    );
  }

  const [entry] = await assemble(client, context.organizationId, [row]);

  if (!entry) {
    throw new OrganizationalNotFoundError(
      "Member was not found in the demo organization.",
    );
  }

  return entry;
}

export async function searchMembersByName(
  input: SearchMembersInput,
): Promise<MemberPage> {
  const parsed = parseInput(searchMembersSchema, input);
  const page = pageWindow(parsed, 50);
  const context = await getOrganizationContext();
  const client = getServiceClient();
  const { data, error, count } = await client
    .from("organization_members")
    .select(MEMBER_SELECT, { count: "exact" })
    .eq("organization_id", context.organizationId)
    .or(nameOrFilter(parsed.query), { referencedTable: "people" })
    .order("display_name", { referencedTable: "people", ascending: true })
    .range(page.offset, page.offset + page.limit - 1);

  if (error || count === null) {
    failQuery(error, "Search members");
  }

  const rows = readRows("Search members", membershipSchema, data ?? []);
  const items = await assemble(client, context.organizationId, rows);

  return { items, limit: page.limit, offset: page.offset, total: count };
}

export async function filterMembersByGroup(
  input: GroupFilterInput,
): Promise<MemberPage> {
  const parsed = parseInput(groupFilterSchema, input);
  const group = await requireGroup(parsed);
  const personIds = await personIdsForGroup(group.id);
  return listMembersByPersonIds(personIds, parsed);
}

export async function filterMembersByOrganizationalRole(
  input: RoleFilterInput,
): Promise<MemberPage> {
  const parsed = parseInput(roleFilterSchema, input);
  const role = await requireRole(parsed);
  const personIds = await personIdsForRole(role.id);
  return listMembersByPersonIds(personIds, parsed);
}

export async function filterMembersByExpertise(
  input: SkillFilterInput,
): Promise<MemberPage> {
  const parsed = parseInput(skillFilterSchema, input);
  const skill = await requireSkill(parsed);

  if (skill.kind !== "expertise") {
    throw new OrganizationalInputError(
      "That skill is an interest. Filter interests with findPeopleSharingInterest.",
    );
  }

  const personIds = await personIdsForSkill(skill.id);
  return listMembersByPersonIds(personIds, parsed);
}

export async function listMembersWithSkill(
  skill: { id: string; kind: "expertise" | "interest" },
  input?: { limit?: number; offset?: number },
): Promise<MemberPage> {
  const personIds = await personIdsForSkill(skill.id);
  return listMembersByPersonIds(personIds, input);
}
