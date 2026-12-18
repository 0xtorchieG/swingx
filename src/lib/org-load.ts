import "server-only";

import { connection } from "next/server";
import {
  toCollaborationWorkspaceView,
  type CollaborationWorkspaceView,
} from "@/agents/collaboration/public";
import { requireWorkflow } from "@/agents/collaboration/workflow";
import {
  getGroupDetails,
  getGroupExpertise,
  getGroupMembers,
  getMemberProfile,
  getOrganizationSocialGraph,
  getOrganizationalSnapshot,
  listAllOrganizationMembers,
  getCollaborationById,
  listCollaborations,
  listExpertiseDistribution,
  listGroups,
  listMemberProfiles,
  listOrganizationalAgents,
  listOrganizationalRoles,
  listRecentActivities,
  listRecentAgentRuns,
} from "@/services";
import { loadInteractionHistory } from "@/lib/interaction-history";
import {
  enrichInteractionHistory,
  participantLookup,
} from "@/lib/interaction-model";
import type { CollaborationSummary } from "@/types/collaboration";
import type { InteractionHistory } from "@/types/interaction-history";
import type {
  AgentParticipant,
  AgentRunSummary,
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
  agents: AgentParticipant[];
  runsByAgentId: Record<string, AgentRunSummary[]>;
}> {
  await connection();
  const [graph, profiles, groups, roles, skills, agents] = await Promise.all([
    getOrganizationSocialGraph(),
    listMemberProfiles(),
    listGroups(),
    listOrganizationalRoles(),
    listExpertiseDistribution(),
    listOrganizationalAgents(),
  ]);
  const runLists = await Promise.all(
    agents.map(async (agent) => [agent.agentId, await listRecentAgentRuns(agent.agentId, 5)] as const),
  );

  return {
    graph,
    profiles,
    groups,
    roles,
    skills,
    agents,
    runsByAgentId: Object.fromEntries(runLists),
  };
}

export async function loadNetworkInteractions(input: {
  profiles: MemberProfile[];
  agents: AgentParticipant[];
}): Promise<InteractionHistory> {
  const history = await loadInteractionHistory();
  return enrichInteractionHistory(
    history,
    participantLookup({ profiles: input.profiles, agents: input.agents }),
  );
}

export async function loadOrganizationalAgents(): Promise<{
  agents: AgentParticipant[];
  runsByAgentId: Record<string, AgentRunSummary[]>;
}> {
  await connection();
  const agents = await listOrganizationalAgents();
  const runLists = await Promise.all(
    agents.map(async (agent) => [agent.agentId, await listRecentAgentRuns(agent.agentId, 5)] as const),
  );

  return {
    agents,
    runsByAgentId: Object.fromEntries(runLists),
  };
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

export async function loadActivity(): Promise<{
  activities: Awaited<ReturnType<typeof listRecentActivities>>;
  interactions: InteractionHistory;
  agents: AgentParticipant[];
}> {
  await connection();
  const [activities, interactions, agents, members] = await Promise.all([
    listRecentActivities({ limit: 50 }),
    loadInteractionHistory(),
    listOrganizationalAgents(),
    listAllOrganizationMembers(),
  ]);

  return {
    activities,
    interactions: enrichInteractionHistory(
      interactions,
      participantLookup({ members, agents }),
    ),
    agents,
  };
}

export async function loadPerson(personId: string): Promise<MemberProfile> {
  await connection();
  return getMemberProfile(personId);
}

export async function loadCollaborationHome(): Promise<{
  collaborations: Array<CollaborationSummary & { workflowTitle: string }>;
  agents: AgentParticipant[];
}> {
  await connection();
  const [collaborations, agents] = await Promise.all([
    listCollaborations(),
    listOrganizationalAgents(),
  ]);

  return {
    collaborations: collaborations.map((item) => ({
      ...item,
      workflowTitle: requireWorkflow(item.workflowId).title,
    })),
    agents,
  };
}

export async function loadCollaborationWorkspace(
  collaborationId: string,
): Promise<CollaborationWorkspaceView | null> {
  await connection();
  const record = await getCollaborationById(collaborationId);
  return record ? toCollaborationWorkspaceView(record) : null;
}
