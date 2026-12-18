import "server-only";

import { z } from "zod";
import type { SkillKind } from "@/types/organization";
import { getOrganizationContext } from "./context";
import { getServiceClient, type ServiceClient } from "./db";
import { OrganizationalNotFoundError } from "./errors";
import { queryList, queryMaybe, uuidSchema } from "./rows";

const groupSchema = z.object({
  id: uuidSchema,
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
});

const roleSchema = z.object({
  id: uuidSchema,
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
});

const skillSchema = z.object({
  id: uuidSchema,
  name: z.string(),
  slug: z.string(),
  kind: z.enum(["expertise", "interest"]),
});

export interface CatalogGroup {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}

export interface CatalogRole {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}

export interface CatalogSkill {
  id: string;
  name: string;
  slug: string;
  kind: SkillKind;
}

async function scopedClient(): Promise<{
  client: ServiceClient;
  organizationId: string;
}> {
  const context = await getOrganizationContext();
  return { client: getServiceClient(), organizationId: context.organizationId };
}

export async function requireGroup(input: {
  groupId?: string;
  groupSlug?: string;
}): Promise<CatalogGroup> {
  const { client, organizationId } = await scopedClient();
  const base = client
    .from("groups")
    .select("id, name, slug, description")
    .eq("organization_id", organizationId);
  const filtered = input.groupId
    ? base.eq("id", input.groupId)
    : base.eq("slug", input.groupSlug ?? "");
  const row = await queryMaybe("Load group", groupSchema, filtered.maybeSingle());

  if (!row) {
    throw new OrganizationalNotFoundError(
      "Group was not found in the demo organization.",
    );
  }

  return row;
}

export async function requireRole(input: {
  roleId?: string;
  roleSlug?: string;
}): Promise<CatalogRole> {
  const { client, organizationId } = await scopedClient();
  const base = client
    .from("organizational_roles")
    .select("id, name, slug, description")
    .eq("organization_id", organizationId);
  const filtered = input.roleId
    ? base.eq("id", input.roleId)
    : base.eq("slug", input.roleSlug ?? "");
  const row = await queryMaybe(
    "Load organizational role",
    roleSchema,
    filtered.maybeSingle(),
  );

  if (!row) {
    throw new OrganizationalNotFoundError(
      "Organizational role was not found in the demo organization.",
    );
  }

  return row;
}

export async function requireSkill(input: {
  skillId?: string;
  skillSlug?: string;
}): Promise<CatalogSkill> {
  const { client, organizationId } = await scopedClient();
  const base = client
    .from("skills")
    .select("id, name, slug, kind")
    .eq("organization_id", organizationId);
  const filtered = input.skillId
    ? base.eq("id", input.skillId)
    : base.eq("slug", input.skillSlug ?? "");
  const row = await queryMaybe("Load skill", skillSchema, filtered.maybeSingle());

  if (!row) {
    throw new OrganizationalNotFoundError(
      "Skill was not found in the demo organization.",
    );
  }

  return row;
}

export async function personIdsForGroup(groupId: string): Promise<string[]> {
  const { client, organizationId } = await scopedClient();
  const rows = await queryList(
    "Load group membership",
    z.object({ person_id: uuidSchema }),
    client
      .from("group_memberships")
      .select("person_id")
      .eq("organization_id", organizationId)
      .eq("group_id", groupId),
  );

  return rows.map((row) => row.person_id);
}

export async function personIdsForRole(roleId: string): Promise<string[]> {
  const { client, organizationId } = await scopedClient();
  const rows = await queryList(
    "Load role assignments",
    z.object({ person_id: uuidSchema }),
    client
      .from("organizational_role_assignments")
      .select("person_id")
      .eq("organization_id", organizationId)
      .eq("role_id", roleId),
  );

  return rows.map((row) => row.person_id);
}

export async function personIdsForSkill(skillId: string): Promise<string[]> {
  const { client, organizationId } = await scopedClient();
  const rows = await queryList(
    "Load people with skill",
    z.object({ person_id: uuidSchema }),
    client
      .from("person_skills")
      .select("person_id")
      .eq("organization_id", organizationId)
      .eq("skill_id", skillId),
  );

  return rows.map((row) => row.person_id);
}

export async function activeMemberPersonIds(): Promise<string[]> {
  const { client, organizationId } = await scopedClient();
  const rows = await queryList(
    "Load active members",
    z.object({ person_id: uuidSchema }),
    client
      .from("organization_members")
      .select("person_id")
      .eq("organization_id", organizationId)
      .eq("membership_status", "active")
      .not("person_id", "is", null),
  );

  return rows.flatMap((row) => (row.person_id ? [row.person_id] : []));
}
