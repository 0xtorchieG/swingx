import "server-only";

import type { OrganizationalSnapshot } from "@/types/organizational-context";
import { listRecentActivities } from "./activity";
import { getOrganizationContext } from "./context";
import { listExpertiseDistribution, listGroups } from "./groups";
import { listOrganizationMembers } from "./member-directory";
import { getOrganizationStatistics } from "./organization";
import { listOrganizationalRoles } from "./roles";
import { getSocialGraphSummary } from "./social-graph";
import { listGoals, listInitiatives, listOpenTasks } from "./work";

export async function getOrganizationalSnapshot(): Promise<OrganizationalSnapshot> {
  const [
    organization,
    statistics,
    goals,
    initiatives,
    groups,
    organizationalRoles,
    directory,
    expertiseDistribution,
    socialGraph,
    openTasks,
    recentActivities,
  ] = await Promise.all([
    getOrganizationContext(),
    getOrganizationStatistics(),
    listGoals(),
    listInitiatives(),
    listGroups(),
    listOrganizationalRoles(),
    listOrganizationMembers({ limit: 100 }),
    listExpertiseDistribution(),
    getSocialGraphSummary({ limit: 5 }),
    listOpenTasks({ limit: 25 }),
    listRecentActivities({ limit: 15 }),
  ]);

  return {
    generatedAt: new Date().toISOString(),
    organization,
    statistics,
    goals,
    initiatives,
    groups,
    organizationalRoles,
    memberDirectory: {
      total: directory.total,
      activeCount: statistics.activeMemberCount,
      inactiveCount: statistics.inactiveMemberCount,
      invitedCount: statistics.invitedMemberCount,
      truncated: directory.total > directory.items.length,
      members: directory.items,
    },
    expertiseDistribution,
    socialGraph,
    openTasks: openTasks.items,
    recentActivities: recentActivities.items,
  };
}
