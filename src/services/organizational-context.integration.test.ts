import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  OrganizationalInputError,
  OrganizationalNotFoundError,
} from "./errors";
import {
  filterMembersByExpertise,
  filterMembersByGroup,
  filterMembersByOrganizationalRole,
  findConnectionsBetweenGroups,
  findMembersAvailable,
  findMembersForEventRequirement,
  findMutualConnections,
  findOverlappingAvailability,
  findPeopleSharingInterest,
  getConnectionsByRelationshipType,
  getDemoOrganizationContext,
  getGoalDetails,
  getGroupDetails,
  getImmediateNetwork,
  getInitiativeDetails,
  getMember,
  getMemberProfile,
  getOrganizationOverview,
  getOrganizationalContextHealth,
  getOrganizationSocialGraph,
  getOrganizationalSnapshot,
  getRelationshipsForPerson,
  getSocialGraphSummary,
  listOrganizationalAgents,
  listMemberProfiles,
  identifyHighlyConnectedMembers,
  listActivitiesForInitiative,
  listCollaborations,
  listGoals,
  listInteractionHistory,
  listOpenTasks,
  listOrganizationMembers,
  listRecentActivities,
  listTasksForGoal,
  searchMembersByName,
} from "./index";

function loadEnvLocal(): void {
  const envPath = path.resolve(process.cwd(), ".env.local");

  if (!existsSync(envPath)) {
    return;
  }

  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();

    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) {
      continue;
    }

    const separator = trimmed.indexOf("=");
    const key = trimmed.slice(0, separator);
    let value = trimmed.slice(separator + 1);

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadEnvLocal();

const hasDatabase = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY,
);

const ORG_ID = "a0000000-0000-4000-8000-000000000001";
const HELENA = "c0000000-0000-4000-8000-000000000001";
const HELENA_ACTOR = "c1000000-0000-4000-8000-000000000001";
const MARCUS = "c0000000-0000-4000-8000-000000000002";
const HANA = "c0000000-0000-4000-8000-000000000031";
const GOAL = "a0000000-0000-4000-8000-000000000002";
const INITIATIVE = "a0000000-0000-4000-8000-000000000003";

describe("hosted organizational context", {
  skip: hasDatabase ? false : "SUPABASE_SERVICE_ROLE_KEY is not set",
  timeout: 120_000,
}, () => {
  it("resolves SwingX Rowing Club and refuses another id at the input boundary", async () => {
    const context = await getDemoOrganizationContext();
    assert.equal(context.organizationId, ORG_ID);
    assert.equal(context.name, "SwingX Rowing Club");
    await assert.rejects(
      () =>
        listOrganizationMembers({
          organizationId: "a0000000-0000-4000-8000-000000000099",
        } as never),
      OrganizationalInputError,
    );
  });

  it("returns the club overview and a 50-member directory", async () => {
    const [overview, directory, page] = await Promise.all([
      getOrganizationOverview(),
      listOrganizationMembers({ limit: 100 }),
      listOrganizationMembers({ limit: 10, offset: 0 }),
    ]);

    assert.equal(overview.organization.name, "SwingX Rowing Club");
    assert.equal(overview.statistics.memberCount, 50);
    assert.equal(overview.statistics.activeMemberCount, 48);
    assert.equal(overview.statistics.inactiveMemberCount, 2);
    assert.equal(overview.statistics.groupCount, 7);
    assert.equal(overview.statistics.organizationalRoleCount, 12);
    assert.equal(overview.statistics.activeGoalCount, 1);
    assert.equal(overview.statistics.activeRelationshipCount, 127);
    assert.equal(directory.total, 50);
    assert.equal(directory.items.length, 50);
    assert.equal(page.total, 50);
    assert.equal(page.items.length, 10);
    assert.ok(directory.items.every((member) => member.personId));
    assert.equal(
      directory.items.filter((member) => member.membershipStatus === "inactive").length,
      2,
    );
  });

  it("builds a member profile with roles, groups, skills, and availability", async () => {
    const profile = await getMemberProfile(HELENA);
    assert.equal(profile.member.displayName, "Helena Voss");
    assert.equal(profile.member.actorId, HELENA_ACTOR);
    assert.equal(profile.member.systemRole, "member");
    assert.ok(profile.member.organizationalRoles.some((role) => role.slug === "club-president"));
    assert.ok(profile.member.groups.some((group) => group.slug === "board-governance"));
    assert.ok(profile.expertise.some((skill) => skill.slug === "event-organization"));
    assert.equal(profile.availability.recorded, true);
    assert.ok(
      profile.availability.windows.some(
        (window) =>
          window.weekday === "saturday" &&
          window.isAvailable &&
          window.startTime === "07:00:00" &&
          window.endTime === "12:00:00",
      ),
    );
    assert.ok(profile.social.relationships.length > 0);
    assert.ok(profile.bio);

    const hana = await getMemberProfile(HANA);
    assert.equal(hana.member.membershipStatus, "inactive");
    assert.ok(
      hana.availability.windows.some(
        (window) => window.weekday === "saturday" && window.isAvailable === false,
      ),
    );
    await assert.rejects(() => getMember("not-a-uuid"), OrganizationalInputError);
    await assert.rejects(
      () => getMember("a0000000-0000-4000-8000-000000000099"),
      OrganizationalNotFoundError,
    );
  });

  it("filters members by name, group, role, expertise, and interest", async () => {
    const [byName, empty, board, presidents, organizers, interests] = await Promise.all([
      searchMembersByName({ query: "Helena" }),
      searchMembersByName({ query: "zzzqqq" }),
      filterMembersByGroup({ groupSlug: "board-governance" }),
      filterMembersByOrganizationalRole({ roleSlug: "club-president" }),
      filterMembersByExpertise({ skillSlug: "event-organization" }),
      findPeopleSharingInterest({ skillSlug: "social-events" }),
    ]);
    const group = await getGroupDetails({ groupSlug: "board-governance" });

    assert.ok(byName.items.some((member) => member.personId === HELENA));
    assert.equal(empty.total, 0);
    assert.equal(board.total, group.memberCount);
    assert.ok(board.items.some((member) => member.personId === HELENA));
    assert.ok(presidents.items.some((member) => member.personId === HELENA));
    assert.equal(presidents.total, 1);
    assert.ok(organizers.items.some((member) => member.personId === HELENA));
    assert.ok(interests.total > 0);
    assert.ok(
      organizers.items.every((member) =>
        member.groups.every((groupRef) => groupRef.slug.length > 0),
      ),
    );
  });

  it("returns organization-scoped graph nodes and edges", async () => {
    const [directory, relationships, network, summary, bridge, grouped] = await Promise.all([
      listOrganizationMembers({ limit: 100 }),
      getRelationshipsForPerson(HELENA),
      getImmediateNetwork(HELENA),
      getSocialGraphSummary(),
      findConnectionsBetweenGroups({
        leftGroupSlug: "coaching-team",
        rightGroupSlug: "board-governance",
      }),
      getConnectionsByRelationshipType(HELENA),
    ]);
    const memberIds = new Set(directory.items.map((member) => member.personId));
    const highlyConnected = await identifyHighlyConnectedMembers({ limit: 5 });

    for (const graph of [relationships, network]) {
      const nodeIds = new Set(graph.nodes.map((node) => node.actorId));
      assert.ok(graph.edges.length > 0);
      for (const edge of graph.edges) {
        assert.ok(nodeIds.has(edge.sourceActorId));
        assert.ok(nodeIds.has(edge.targetActorId));
      }
      for (const node of graph.nodes) {
        if (node.actorType === "human") {
          assert.ok(node.personId && memberIds.has(node.personId));
          assert.equal(node.agentId, null);
        } else {
          assert.ok(node.agentId);
          assert.equal(node.personId, null);
        }
      }
    }

    const [fullGraph, profiles] = await Promise.all([
      getOrganizationSocialGraph(),
      listMemberProfiles(),
    ]);
    assert.equal(fullGraph.nodes.length, 53);
    assert.equal(fullGraph.nodes.filter((node) => node.actorType === "human").length, 50);
    assert.equal(fullGraph.nodes.filter((node) => node.actorType === "agent").length, 3);
    assert.equal(fullGraph.edges.length, 127);
    assert.equal(fullGraph.truncated, false);
    assert.ok(
      fullGraph.nodes
        .filter((node) => node.actorType === "human")
        .every((node) => node.personId && node.agentId === null),
    );
    assert.ok(
      fullGraph.nodes
        .filter((node) => node.actorType === "agent")
        .every((node) => node.agentId && node.personId === null),
    );
    assert.equal(profiles.length, 50);
    assert.ok(profiles.some((profile) => profile.member.personId === HELENA && profile.expertise.length > 0));

    assert.equal(summary.actorCount, 53);
    assert.equal(summary.activeRelationshipCount, 127);
    assert.ok(summary.highlyConnected.length > 0);
    assert.ok(
      highlyConnected.every((entry, index) =>
        index === 0 ? true : entry.connectionCount <= highlyConnected[index - 1].connectionCount,
      ),
    );
    assert.ok(
      bridge.sharedMembers.some(
        (member) =>
          member.groups.some((group) => group.slug === "coaching-team") &&
          member.groups.some((group) => group.slug === "board-governance"),
      ),
    );
    const bridgeNodeIds = new Set(bridge.graph.nodes.map((node) => node.actorId));
    for (const edge of bridge.graph.edges) {
      assert.ok(bridgeNodeIds.has(edge.sourceActorId));
      assert.ok(bridgeNodeIds.has(edge.targetActorId));
    }
    assert.equal(grouped.personId, HELENA);
    assert.ok(grouped.groups.length > 0);

    const neighbor = network.nodes.find((node) => node.personId && node.personId !== HELENA);
    assert.ok(neighbor?.personId);
    const mutual = await findMutualConnections({
      personId: HELENA,
      otherPersonId: neighbor.personId,
    });
    assert.ok(
      mutual.mutual.every(
        (node) => node.personId !== HELENA && node.personId !== neighbor.personId,
      ),
    );
  });

  it("matches availability without treating missing or blocked time as free", async () => {
    const [saturday, earlyMonday, overlap, staff] = await Promise.all([
      findMembersAvailable({
        weekday: "saturday",
        startTime: "09:00",
        endTime: "11:00",
      }),
      findMembersAvailable({
        weekday: "monday",
        startTime: "03:00",
        endTime: "04:00",
      }),
      findOverlappingAvailability({ personIds: [HELENA, MARCUS] }),
      findMembersForEventRequirement({
        weekday: "saturday",
        startTime: "09:00",
        endTime: "11:00",
        skillSlug: "event-organization",
      }),
    ]);

    assert.ok(saturday.items.some((item) => item.member.personId === HELENA));
    assert.ok(saturday.items.every((item) => item.member.membershipStatus === "active"));
    assert.equal(
      saturday.items.some((item) => item.member.personId === HANA),
      false,
    );
    assert.equal(
      earlyMonday.items.some((item) => item.member.personId === HELENA),
      false,
    );
    for (const item of saturday.items) {
      assert.ok(
        item.availableIntervals.some(
          (interval) => interval.startTime <= "09:00:00" && interval.endTime >= "11:00:00",
        ),
      );
    }
    assert.deepEqual(overlap.peopleWithoutRecordedAvailability, []);
    assert.ok(
      overlap.overlaps.some(
        (interval) =>
          interval.weekday === "saturday" &&
          interval.startTime === "08:00:00" &&
          interval.endTime === "12:00:00",
      ),
    );
    assert.ok(staff.items.some((item) => item.member.personId === HELENA));
    await assert.rejects(
      () =>
        findOverlappingAvailability({
          personIds: [HELENA, "a0000000-0000-4000-8000-000000000099"],
        }),
      OrganizationalNotFoundError,
    );
  });

  it("keeps goals, initiatives, tasks, and activities on the demo organization", async () => {
    const before = await listRecentActivities({ limit: 1 });
    const [goals, goal, initiative, goalTasks, openTasks, initiativeActivity, after] =
      await Promise.all([
        listGoals(),
        getGoalDetails(GOAL),
        getInitiativeDetails(INITIATIVE),
        listTasksForGoal(GOAL),
        listOpenTasks(),
        listActivitiesForInitiative(INITIATIVE),
        listRecentActivities({ limit: 1 }),
      ]);

    assert.ok(goals.some((item) => item.id === GOAL && item.status === "active"));
    assert.equal(goal.goal.title, "Organize an introductory rowing day");
    assert.ok(goal.initiatives.some((item) => item.id === INITIATIVE));
    assert.equal(initiative.initiative.status, "planned");
    assert.equal(initiative.goal?.id, GOAL);
    assert.ok(Array.isArray(goalTasks.items));
    assert.ok(openTasks.total >= 0);
    assert.ok(Array.isArray(initiativeActivity.items));
    assert.equal(before.total, after.total);
  });

  it("returns one shared snapshot and a healthy context check", async () => {
    const before = await listRecentActivities({ limit: 1 });
    const [snapshot, health] = await Promise.all([
      getOrganizationalSnapshot(),
      getOrganizationalContextHealth(),
    ]);
    const after = await listRecentActivities({ limit: 1 });

    assert.equal(snapshot.organization.organizationId, ORG_ID);
    assert.equal(snapshot.organization.name, "SwingX Rowing Club");
    assert.equal(snapshot.statistics.memberCount, 50);
    assert.equal(snapshot.memberDirectory.total, 50);
    assert.equal(snapshot.memberDirectory.truncated, false);
    assert.equal(snapshot.memberDirectory.members.length, 50);
    assert.equal(snapshot.groups.length, 7);
    assert.equal(snapshot.organizationalRoles.length, 12);
    assert.ok(snapshot.goals.some((goal) => goal.id === GOAL));
    assert.ok(snapshot.initiatives.some((initiative) => initiative.id === INITIATIVE));
    assert.ok(
      snapshot.expertiseDistribution.some(
        (skill) => skill.slug === "event-organization" && skill.memberCount > 0,
      ),
    );
    assert.equal(snapshot.socialGraph.activeRelationshipCount, 127);
    assert.ok(snapshot.socialGraph.highlyConnected.length > 0);
    assert.ok(Array.isArray(snapshot.openTasks));
    assert.ok(Array.isArray(snapshot.recentActivities));
    assert.equal(before.total, after.total);
    assert.equal(health.status, "ok");
    assert.equal(health.organization?.id, ORG_ID);
    const report = JSON.stringify(health);
    assert.equal(/service_role|postgres:\/\/|password|secret/i.test(report), false);
  });

  it("registers three organizational agents as actor participants", async () => {
    const [agents, graph, health] = await Promise.all([
      listOrganizationalAgents(),
      getOrganizationSocialGraph(),
      getOrganizationalContextHealth(),
    ]);
    const definitionIds = agents.map((agent) => agent.definitionId).sort();
    const agentNodes = graph.nodes.filter((node) => node.actorType === "agent");

    assert.equal(agents.length, 3);
    assert.deepEqual(definitionIds, [
      "communications-agent",
      "event-planner",
      "organization-coordinator",
    ]);
    assert.ok(agents.every((agent) => agent.actorId && agent.agentId && agent.allowedTools.length > 0));
    assert.equal(agentNodes.length, 3);
    assert.ok(
      agents.every((agent) =>
        agentNodes.some((node) => node.agentId === agent.agentId && node.actorId === agent.actorId),
      ),
    );
    assert.ok(health.checks.some((check) => check.name === "agents" && check.ok));
  });

  it("exposes seeded interaction history without changing social relationships", async () => {
    const coordinator = "e0000000-0000-4000-8000-000000000001";
    const claire = "c0000000-0000-4000-8000-000000000014";
    const [
      history,
      seeded,
      byInitiative,
      byCoordinator,
      byType,
      collaborations,
      graph,
      openTasks,
    ] = await Promise.all([
      listInteractionHistory({ limit: 100 }),
      listInteractionHistory({ seededOnly: true, limit: 100 }),
      listInteractionHistory({ initiativeId: INITIATIVE, limit: 100 }),
      listInteractionHistory({
        actorType: "agent",
        actorId: coordinator,
        limit: 100,
      }),
      listInteractionHistory({
        eventType: "responsibility.proposed",
        seededOnly: true,
        limit: 100,
      }),
      listCollaborations(),
      getOrganizationSocialGraph(),
      listOpenTasks(),
    ]);

    assert.ok(history.total >= 30);
    assert.ok(seeded.total >= 30);
    assert.ok(seeded.items.every((event) => event.isSeededDemoHistory));
    assert.ok(seeded.items.some((event) => event.isSimulated));
    assert.ok(
      seeded.items.some(
        (event) =>
          event.sourceActor?.actorType === "human" &&
          event.targetActor?.actorType === "agent",
      ),
    );
    assert.ok(
      seeded.items.some(
        (event) =>
          event.sourceActor?.actorType === "agent" &&
          event.targetActor?.actorType === "human" &&
          event.targetActor.actorId === claire,
      ),
    );
    assert.ok(
      seeded.items.some(
        (event) =>
          event.sourceActor?.actorType === "agent" &&
          event.targetActor?.actorType === "agent",
      ),
    );
    assert.ok(byInitiative.total >= 30);
    assert.ok(byCoordinator.total > 0);
    assert.equal(byType.total, 4);
    assert.ok(
      collaborations.some(
        (item) =>
          item.id === "f3000000-0000-4000-8000-000000000001" &&
          item.status === "completed",
      ),
    );
    assert.equal(graph.edges.length, 127);
    assert.equal(openTasks.total, 0);
  });
});
