import "server-only";

import { connection } from "next/server";
import {
  getGroupDetails,
  getGroupExpertise,
  getGroupMembers,
  getMemberProfile,
  getOrganizationSocialGraph,
  getOrganizationalSnapshot,
  listAllOrganizationMembers,
  listExpertiseDistribution,
  listGroups,
  listMemberProfiles,
  listOrganizationalRoles,
  listRecentActivities,
} from "@/services";
import type {
  GroupExpertise,
  GroupSummary,
  MemberDirectoryEntry,
  MemberPage,
  MemberProfile,
  OrganizationalSnapshot,
  SocialGraph,
} from "@/types/organizational-context";

export async function loadOverview(): Promise<OrganizationalSnapshot> {
  await connection();
  return getOrganizationalSnapshot();
}

export async function loadNetworkExplorer(): Promise<{
  graph: SocialGraph;
  profiles: MemberProfile[];
  groups: GroupSummary[];
  roles: Awaited<ReturnType<typeof listOrganizationalRoles>>;
  skills: Awaited<ReturnType<typeof listExpertiseDistribution>>;
}> {
  await connection();
  const [graph, profiles, groups, roles, skills] = await Promise.all([
    getOrganizationSocialGraph(),
    listMemberProfiles(),
    listGroups(),
    listOrganizationalRoles(),
    listExpertiseDistribution(),
  ]);

  return { graph, profiles, groups, roles, skills };
}

export async function loadGroupsExplorer(): Promise<{
  groups: GroupSummary[];
  skills: Awaited<ReturnType<typeof listExpertiseDistribution>>;
  members: MemberDirectoryEntry[];
}> {
  await connection();
  const [groups, skills, members] = await Promise.all([
    listGroups(),
    listExpertiseDistribution(),
    listAllOrganizationMembers(),
  ]);

  return { groups, skills, members };
}

export async function loadGroupExplorer(slug: string): Promise<{
  group: GroupSummary;
  members: MemberPage;
  expertise: GroupExpertise;
}> {
  await connection();
  const [group, members, expertise] = await Promise.all([
    getGroupDetails({ groupSlug: slug }),
    getGroupMembers({ groupSlug: slug, limit: 100 }),
    getGroupExpertise({ groupSlug: slug }),
  ]);

  return { group, members, expertise };
}

export async function loadActivity() {
  await connection();
  return listRecentActivities({ limit: 50 });
}

export async function loadPerson(personId: string): Promise<MemberProfile> {
  await connection();
  return getMemberProfile(personId);
}
