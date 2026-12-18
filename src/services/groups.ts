import "server-only";

import { z } from "zod";
import type {
  GroupExpertise,
  GroupSummary,
  MemberPage,
  SkillDistribution,
} from "@/types/organizational-context";
import {
  personIdsForGroup,
  requireGroup,
  requireSkill,
} from "./catalog";
import { getOrganizationContext } from "./context";
import { getServiceClient } from "./db";
import { OrganizationalInputError, parseInput } from "./errors";
import {
  groupIdentitySchema,
  pageWindow,
  skillFilterSchema,
  type GroupFilterInput,
  type GroupIdentityInput,
  type SkillFilterInput,
} from "./inputs";
import {
  filterMembersByExpertise,
  filterMembersByGroup,
  listMembersWithSkill,
} from "./member-directory";
import { queryList, uuidSchema } from "./rows";

const groupRowSchema = z.object({
  id: uuidSchema,
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
});

const skillRowSchema = z.object({
  id: uuidSchema,
  name: z.string(),
  slug: z.string(),
  kind: z.enum(["expertise", "interest"]),
});

const assignmentSchema = z.object({
  person_id: uuidSchema,
  skill_id: uuidSchema,
});

function distributionFrom(
  skills: z.infer<typeof skillRowSchema>[],
  assignments: z.infer<typeof assignmentSchema>[],
): SkillDistribution[] {
  const people = new Map<string, Set<string>>();

  for (const assignment of assignments) {
    const holders = people.get(assignment.skill_id) ?? new Set<string>();
    holders.add(assignment.person_id);
    people.set(assignment.skill_id, holders);
  }

  return skills
    .map((skill) => ({
      skillId: skill.id,
      name: skill.name,
      slug: skill.slug,
      kind: skill.kind,
      memberCount: people.get(skill.id)?.size ?? 0,
    }))
    .sort((left, right) => left.name.localeCompare(right.name));
}

export async function listGroups(): Promise<GroupSummary[]> {
  const context = await getOrganizationContext();
  const client = getServiceClient();
  const [groups, memberships] = await Promise.all([
    queryList(
      "Load groups",
      groupRowSchema,
      client
        .from("groups")
        .select("id, name, slug, description")
        .eq("organization_id", context.organizationId)
        .order("name", { ascending: true }),
    ),
    queryList(
      "Load group membership counts",
      z.object({ group_id: uuidSchema }),
      client
        .from("group_memberships")
        .select("group_id")
        .eq("organization_id", context.organizationId),
    ),
  ]);
  const counts = new Map<string, number>();

  for (const membership of memberships) {
    counts.set(membership.group_id, (counts.get(membership.group_id) ?? 0) + 1);
  }

  return groups.map((group) => ({
    id: group.id,
    name: group.name,
    slug: group.slug,
    description: group.description,
    memberCount: counts.get(group.id) ?? 0,
  }));
}

export async function getGroupDetails(
  input: GroupIdentityInput,
): Promise<GroupSummary> {
  const parsed = parseInput(groupIdentitySchema, input);
  const group = await requireGroup(parsed);
  const personIds = await personIdsForGroup(group.id);

  return {
    id: group.id,
    name: group.name,
    slug: group.slug,
    description: group.description,
    memberCount: personIds.length,
  };
}

export async function getGroupMembers(input: GroupFilterInput): Promise<MemberPage> {
  return filterMembersByGroup(input);
}

export async function getGroupExpertise(
  input: GroupIdentityInput,
): Promise<GroupExpertise> {
  const group = await getGroupDetails(input);
  const context = await getOrganizationContext();
  const client = getServiceClient();
  const personIds = await personIdsForGroup(group.id);
  const assignments =
    personIds.length === 0
      ? []
      : await queryList(
          "Load group skills",
          assignmentSchema,
          client
            .from("person_skills")
            .select("person_id, skill_id")
            .eq("organization_id", context.organizationId)
            .in("person_id", personIds),
        );
  const skillIds = [...new Set(assignments.map((row) => row.skill_id))];
  const skills =
    skillIds.length === 0
      ? []
      : await queryList(
          "Load skills",
          skillRowSchema,
          client
            .from("skills")
            .select("id, name, slug, kind")
            .eq("organization_id", context.organizationId)
            .in("id", skillIds),
        );
  const distribution = distributionFrom(skills, assignments);

  return {
    group,
    expertise: distribution.filter((skill) => skill.kind === "expertise"),
    interests: distribution.filter((skill) => skill.kind === "interest"),
  };
}

export async function findMembersWithSkill(
  input: SkillFilterInput,
): Promise<MemberPage> {
  return filterMembersByExpertise(input);
}

export async function findPeopleSharingInterest(
  input: SkillFilterInput,
): Promise<MemberPage> {
  const parsed = parseInput(skillFilterSchema, input);
  const skill = await requireSkill(parsed);

  if (skill.kind !== "interest") {
    throw new OrganizationalInputError(
      "That skill is expertise. Filter expertise with findMembersWithSkill.",
    );
  }

  return listMembersWithSkill(skill, pageWindow(parsed, 50));
}

export async function listExpertiseDistribution(): Promise<SkillDistribution[]> {
  const context = await getOrganizationContext();
  const client = getServiceClient();
  const [skills, assignments] = await Promise.all([
    queryList(
      "Load skill catalog",
      skillRowSchema,
      client
        .from("skills")
        .select("id, name, slug, kind")
        .eq("organization_id", context.organizationId)
        .order("name", { ascending: true }),
    ),
    queryList(
      "Load skill assignments",
      assignmentSchema,
      client
        .from("person_skills")
        .select("person_id, skill_id")
        .eq("organization_id", context.organizationId),
    ),
  ]);

  return distributionFrom(skills, assignments);
}
