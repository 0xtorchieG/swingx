import { z } from "zod";
import {
  findMembersAvailable,
  findMembersForEventRequirement,
  findMutualConnections,
  findPeopleSharingInterest,
  getGroupDetails,
  getGroupMembers,
  getImmediateNetwork,
  getMemberAvailability,
  getMemberProfile,
  getOrganizationOverview,
  getOrganizationStatistics,
  getRelationshipsForPerson,
  getSocialGraphSummary,
  identifyHighlyConnectedMembers,
  listExpertiseDistribution,
  listGoals,
  listGroups,
  listInitiatives,
  listOpenTasks,
  listOrganizationalRoles,
  listRecentActivities,
  searchMembersByName,
} from "@/services";
import { filterMembersByExpertise } from "@/services/member-directory";
import { OrganizationalNotFoundError } from "@/services/errors";
import {
  activityPageSchema,
  groupFilterSchema,
  groupIdentitySchema,
  highlyConnectedSchema,
  mutualConnectionsSchema,
  openTaskQuerySchema,
  searchMembersSchema,
  skillFilterSchema,
} from "@/services/inputs";
import { uuidSchema } from "@/services/rows";
import { createTool, ToolRegistry } from "./registry";
import type { ToolDefinition } from "./types";

const emptySchema = z.object({}).strict();
const personIdSchema = z.object({ personId: uuidSchema }).strict();
const toolTimeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/);
const availabilityToolSchema = z
  .object({
    weekday: z.enum([
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
      "sunday",
    ]),
    startTime: toolTimeSchema.optional(),
    endTime: toolTimeSchema.optional(),
    limit: z.number().int().min(1).max(100).optional(),
    offset: z.number().int().min(0).optional(),
  })
  .strict();
const eventRequirementToolSchema = availabilityToolSchema.extend({
  skillSlug: z.string().trim().min(1).max(80).optional(),
  groupSlug: z.string().trim().min(1).max(80).optional(),
});

async function withMissing<T>(work: () => Promise<T>): Promise<T | { missing: true; message: string }> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof OrganizationalNotFoundError) {
      return { missing: true, message: error.message };
    }

    throw error;
  }
}

export const getOrganizationOverviewTool = createTool({
  name: "get_organization_overview",
  description:
    "Get the demo organization's name, purpose and high-level statistics. Use this first when asked for an overview.",
  inputSchema: emptySchema,
  execute: () => getOrganizationOverview(),
});

export const getOrganizationStatisticsTool = createTool({
  name: "get_organization_statistics",
  description: "Get counts of members, groups, roles, goals, tasks and relationships.",
  inputSchema: emptySchema,
  execute: () => getOrganizationStatistics(),
});

export const searchMembersTool = createTool({
  name: "search_members",
  description: "Search organization members by name. Does not invent people.",
  inputSchema: searchMembersSchema,
  execute: (input) => searchMembersByName(input),
});

export const getMemberProfileTool = createTool({
  name: "get_member_profile",
  description:
    "Get one member's profile: roles, groups, expertise, interests, availability and social ties. personId must be a real member UUID.",
  inputSchema: personIdSchema,
  execute: ({ personId }) => withMissing(() => getMemberProfile(personId)),
});

export const listGroupsTool = createTool({
  name: "list_groups",
  description: "List organizational groups and member counts.",
  inputSchema: emptySchema,
  execute: () => listGroups(),
});

export const getGroupDetailsTool = createTool({
  name: "get_group_details",
  description: "Get one group by id or slug, including member count.",
  inputSchema: groupIdentitySchema,
  execute: (input) => withMissing(() => getGroupDetails(input)),
});

export const getGroupMembersTool = createTool({
  name: "get_group_members",
  description: "List members of a group. Provide groupId or groupSlug.",
  inputSchema: groupFilterSchema,
  execute: (input) => withMissing(() => getGroupMembers(input)),
});

export const listOrganizationalRolesTool = createTool({
  name: "list_organizational_roles",
  description: "List club jobs such as Head Coach or Event Organizer, with assignee counts.",
  inputSchema: emptySchema,
  execute: () => listOrganizationalRoles(),
});

export const listExpertiseDistributionTool = createTool({
  name: "list_expertise_distribution",
  description: "List skills and interests with how many members hold each.",
  inputSchema: emptySchema,
  execute: () => listExpertiseDistribution(),
});

export const findMembersWithExpertiseTool = createTool({
  name: "find_members_with_expertise",
  description:
    "Find members who have a given expertise skill. Provide skillId or skillSlug. Do not use this for interests.",
  inputSchema: skillFilterSchema,
  execute: (input) => withMissing(() => filterMembersByExpertise(input)),
});

export const findPeopleSharingInterestTool = createTool({
  name: "find_people_sharing_interest",
  description:
    "Find members who share an interest. Provide skillId or skillSlug for an interest, not an expertise.",
  inputSchema: skillFilterSchema,
  execute: (input) => withMissing(() => findPeopleSharingInterest(input)),
});

export const getSocialGraphSummaryTool = createTool({
  name: "get_social_graph_summary",
  description:
    "Summarize the social graph: actor count, relationship counts by type, and highly connected members.",
  inputSchema: highlyConnectedSchema,
  execute: (input) => getSocialGraphSummary(input),
});

export const identifyHighlyConnectedMembersTool = createTool({
  name: "identify_highly_connected_members",
  description: "List the most connected organizational actors by active relationship degree.",
  inputSchema: highlyConnectedSchema,
  execute: (input) => identifyHighlyConnectedMembers(input),
});

export const getRelationshipsForPersonTool = createTool({
  name: "get_relationships_for_person",
  description: "Get the immediate social relationships for one member.",
  inputSchema: personIdSchema,
  execute: ({ personId }) => withMissing(() => getRelationshipsForPerson(personId)),
});

export const findMutualConnectionsTool = createTool({
  name: "find_mutual_connections",
  description: "Find members connected to both of two people.",
  inputSchema: mutualConnectionsSchema,
  execute: (input) => withMissing(() => findMutualConnections(input)),
});

export const getImmediateNetworkTool = createTool({
  name: "get_immediate_network",
  description: "Get a one-hop subgraph around a member.",
  inputSchema: personIdSchema,
  execute: ({ personId }) => withMissing(() => getImmediateNetwork(personId)),
});

export const getMemberAvailabilityTool = createTool({
  name: "get_member_availability",
  description:
    "Get recorded weekly availability for one member. Missing records mean unknown, not free.",
  inputSchema: personIdSchema,
  execute: ({ personId }) => withMissing(() => getMemberAvailability(personId)),
});

export const findMembersAvailableTool = createTool({
  name: "find_members_available",
  description:
    "Find currently active members recorded as available on a weekday, optionally within a time window.",
  inputSchema: availabilityToolSchema,
  execute: (input) => findMembersAvailable(input),
});

export const findMembersForEventRequirementTool = createTool({
  name: "find_members_for_event_requirement",
  description:
    "Find active members who match a weekday availability window and optional skill or group.",
  inputSchema: eventRequirementToolSchema,
  execute: (input) => findMembersForEventRequirement(input),
});

export const listGoalsTool = createTool({
  name: "list_goals",
  description: "List organizational goals.",
  inputSchema: emptySchema,
  execute: () => listGoals(),
});

export const listInitiativesTool = createTool({
  name: "list_initiatives",
  description: "List organizational initiatives.",
  inputSchema: emptySchema,
  execute: () => listInitiatives(),
});

export const listOpenTasksTool = createTool({
  name: "list_open_tasks",
  description: "List open tasks (todo, in progress, or blocked).",
  inputSchema: openTaskQuerySchema,
  execute: (input) => listOpenTasks(input),
});

export const listRecentActivitiesTool = createTool({
  name: "list_recent_activities",
  description:
    "List recent recorded organizational activity. Seeded demo history is marked in metadata.seeded. Empty means none has been recorded.",
  inputSchema: activityPageSchema,
  execute: (input) => listRecentActivities(input),
});

export const ORGANIZATIONAL_TOOLS: ToolDefinition[] = [
  getOrganizationOverviewTool,
  getOrganizationStatisticsTool,
  searchMembersTool,
  getMemberProfileTool,
  listGroupsTool,
  getGroupDetailsTool,
  getGroupMembersTool,
  listOrganizationalRolesTool,
  listExpertiseDistributionTool,
  findMembersWithExpertiseTool,
  findPeopleSharingInterestTool,
  getSocialGraphSummaryTool,
  identifyHighlyConnectedMembersTool,
  getRelationshipsForPersonTool,
  findMutualConnectionsTool,
  getImmediateNetworkTool,
  getMemberAvailabilityTool,
  findMembersAvailableTool,
  findMembersForEventRequirementTool,
  listGoalsTool,
  listInitiativesTool,
  listOpenTasksTool,
  listRecentActivitiesTool,
];

export function createOrganizationalToolRegistry(): ToolRegistry {
  const registry = new ToolRegistry();

  for (const tool of ORGANIZATIONAL_TOOLS) {
    registry.register(tool);
  }

  return registry;
}
