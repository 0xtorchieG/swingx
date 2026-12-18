import "server-only";

import type {
  OrganizationContext,
  OrganizationOverview,
  OrganizationStatistics,
} from "@/types/organizational-context";
import { getOrganizationContext } from "./context";
import { getServiceClient, type ServiceClient } from "./db";
import { queryCount } from "./rows";

const OPEN_TASK_STATUSES = ["todo", "in_progress", "blocked"] as const;

async function loadStatistics(
  client: ServiceClient,
  organizationId: string,
): Promise<OrganizationStatistics> {
  const members = () =>
    client
      .from("organization_members")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId);

  const [
    memberCount,
    activeMemberCount,
    inactiveMemberCount,
    invitedMemberCount,
    groupCount,
    organizationalRoleCount,
    activeGoalCount,
    activeInitiativeCount,
    openTaskCount,
    activeRelationshipCount,
    activityCount,
  ] = await Promise.all([
    queryCount("Count members", members()),
    queryCount(
      "Count active members",
      members().eq("membership_status", "active"),
    ),
    queryCount(
      "Count inactive members",
      members().eq("membership_status", "inactive"),
    ),
    queryCount(
      "Count invited members",
      members().eq("membership_status", "invited"),
    ),
    queryCount(
      "Count groups",
      client
        .from("groups")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", organizationId),
    ),
    queryCount(
      "Count organizational roles",
      client
        .from("organizational_roles")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", organizationId),
    ),
    queryCount(
      "Count active goals",
      client
        .from("goals")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", organizationId)
        .eq("status", "active"),
    ),
    queryCount(
      "Count active initiatives",
      client
        .from("initiatives")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", organizationId)
        .eq("status", "active"),
    ),
    queryCount(
      "Count open tasks",
      client
        .from("tasks")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", organizationId)
        .in("status", [...OPEN_TASK_STATUSES]),
    ),
    queryCount(
      "Count relationships",
      client
        .from("social_relationships")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", organizationId)
        .eq("status", "active"),
    ),
    queryCount(
      "Count activities",
      client
        .from("activities")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", organizationId),
    ),
  ]);

  return {
    memberCount,
    activeMemberCount,
    inactiveMemberCount,
    invitedMemberCount,
    groupCount,
    organizationalRoleCount,
    activeGoalCount,
    activeInitiativeCount,
    openTaskCount,
    activeRelationshipCount,
    activityCount,
  };
}

export async function getOrganizationDetails(): Promise<OrganizationContext> {
  return getOrganizationContext();
}

export async function getOrganizationStatistics(): Promise<OrganizationStatistics> {
  const context = await getOrganizationContext();
  return loadStatistics(getServiceClient(), context.organizationId);
}

export async function getOrganizationOverview(): Promise<OrganizationOverview> {
  const organization = await getOrganizationContext();
  const statistics = await loadStatistics(
    getServiceClient(),
    organization.organizationId,
  );

  return { organization, statistics };
}
