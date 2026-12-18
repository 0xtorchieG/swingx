import "server-only";

import { z } from "zod";
import type { MemberProfile, SkillRef } from "@/types/organizational-context";
import { getMemberAvailability, listAvailabilityByPerson } from "./availability";
import { getOrganizationContext } from "./context";
import { getServiceClient } from "./db";
import { OrganizationalNotFoundError, parseInput } from "./errors";
import { relationshipsForViewer } from "./graph-model";
import { getMember, listAllOrganizationMembers } from "./member-directory";
import { chunk, embedded, queryMaybe, queryList, uuidSchema } from "./rows";
import {
  getOrganizationSocialGraph,
  getRelationshipsForPerson,
} from "./social-graph";

const narrativeSchema = z.object({
  bio: z.string().nullable(),
  joined_at: z.string().nullable(),
});

const skillSchema = z.object({
  proficiency: z
    .enum(["novice", "intermediate", "advanced", "expert"])
    .nullable(),
  skills: embedded(
    z.object({
      id: uuidSchema,
      name: z.string(),
      slug: z.string(),
      kind: z.enum(["expertise", "interest"]),
    }),
  ),
});

export async function getMemberProfile(personId: string): Promise<MemberProfile> {
  const id = parseInput(uuidSchema, personId);
  const member = await getMember(id);
  const context = await getOrganizationContext();
  const client = getServiceClient();
  const [narrative, skillRows, availability, graph] = await Promise.all([
    queryMaybe(
      "Load member profile",
      narrativeSchema,
      client.from("people").select("bio, joined_at").eq("id", member.personId).maybeSingle(),
    ),
    queryList(
      "Load member skills",
      skillSchema,
      client
        .from("person_skills")
        .select("proficiency, skills (id, name, slug, kind)")
        .eq("organization_id", context.organizationId)
        .eq("person_id", member.personId),
    ),
    getMemberAvailability(member.personId),
    member.actorId
      ? getRelationshipsForPerson(member.personId)
      : Promise.resolve(null),
  ]);

  if (!narrative) {
    throw new OrganizationalNotFoundError(
      "Member was not found in the demo organization.",
    );
  }

  const skills: SkillRef[] = skillRows
    .map((row) => ({
      skillId: row.skills.id,
      name: row.skills.name,
      slug: row.skills.slug,
      kind: row.skills.kind,
      proficiency: row.proficiency,
    }))
    .sort((left, right) => left.name.localeCompare(right.name));

  return {
    member,
    bio: narrative.bio,
    joinedAt: narrative.joined_at,
    expertise: skills.filter((skill) => skill.kind === "expertise"),
    interests: skills.filter((skill) => skill.kind === "interest"),
    availability: {
      recorded: availability.recorded,
      windows: availability.windows,
    },
    social: {
      actorId: member.actorId,
      relationships:
        member.actorId && graph
          ? relationshipsForViewer(member.actorId, graph)
          : [],
    },
  };
}

const narrativeWithIdSchema = z.object({
  id: uuidSchema,
  bio: z.string().nullable(),
  joined_at: z.string().nullable(),
});

export async function listMemberProfiles(): Promise<MemberProfile[]> {
  const members = await listAllOrganizationMembers();
  const personIds = members.map((member) => member.personId);

  if (personIds.length === 0) {
    return [];
  }

  const context = await getOrganizationContext();
  const client = getServiceClient();
  const skillRowSchema = z.object({
    person_id: uuidSchema,
    proficiency: z
      .enum(["novice", "intermediate", "advanced", "expert"])
      .nullable(),
    skills: embedded(
      z.object({
        id: uuidSchema,
        name: z.string(),
        slug: z.string(),
        kind: z.enum(["expertise", "interest"]),
      }),
    ),
  });
  const [narratives, skillParts, availability, graph] = await Promise.all([
    Promise.all(
      chunk(personIds, 100).map((ids) =>
        queryList(
          "Load member narratives",
          narrativeWithIdSchema,
          client.from("people").select("id, bio, joined_at").in("id", ids),
        ),
      ),
    ),
    Promise.all(
      chunk(personIds, 100).map((ids) =>
        queryList(
          "Load member skills",
          skillRowSchema,
          client
            .from("person_skills")
            .select("person_id, proficiency, skills (id, name, slug, kind)")
            .eq("organization_id", context.organizationId)
            .in("person_id", ids),
        ),
      ),
    ),
    listAvailabilityByPerson(personIds),
    getOrganizationSocialGraph(),
  ]);
  const narrativeById = new Map(
    narratives.flat().map((row) => [row.id, row] as const),
  );
  const skillsByPerson = new Map<string, SkillRef[]>();

  for (const row of skillParts.flat()) {
    const current = skillsByPerson.get(row.person_id) ?? [];
    current.push({
      skillId: row.skills.id,
      name: row.skills.name,
      slug: row.skills.slug,
      kind: row.skills.kind,
      proficiency: row.proficiency,
    });
    skillsByPerson.set(row.person_id, current);
  }

  for (const skills of skillsByPerson.values()) {
    skills.sort((left, right) => left.name.localeCompare(right.name));
  }

  return members.map((member) => {
    const narrative = narrativeById.get(member.personId);
    const skills = skillsByPerson.get(member.personId) ?? [];
    const memberAvailability = availability[member.personId] ?? {
      recorded: false,
      windows: [],
    };

    return {
      member,
      bio: narrative?.bio ?? null,
      joinedAt: narrative?.joined_at ?? null,
      expertise: skills.filter((skill) => skill.kind === "expertise"),
      interests: skills.filter((skill) => skill.kind === "interest"),
      availability: memberAvailability,
      social: {
        actorId: member.actorId,
        relationships: member.actorId
          ? relationshipsForViewer(member.actorId, graph)
          : [],
      },
    };
  });
}
