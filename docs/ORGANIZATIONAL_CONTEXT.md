# Shared organizational context

SwingX agents will share one picture of the club. That picture is this service layer. It is not a prompt, a copy of the database, or a per-agent cache.

The hosted database already holds SwingX Rowing Club: 50 fictional members, 7 groups, 12 organizational roles, expertise and interests, weekly availability, 127 social relationships, one active goal, and one planned initiative. This ticket reads that data. It does not add authentication, agents, or a public API.

## Demo organization

The active organization is fixed on the server:

| | |
| --- | --- |
| Name | SwingX Rowing Club |
| Id | `a0000000-0000-4000-8000-000000000001` |

`getDemoOrganizationContext()` loads that row with the service-role client. If the row is missing, it throws `DemoOrganizationMissingError`. It does not pick another organization.

`getOrganizationContext()` is the function every other service calls. Today it returns the demo context. A later ticket can replace that one function with a session check. The queries underneath already take the resolved id from that context, so they do not need to be rewritten for a second club.

Callers cannot pass an organization id. Input objects are strict, so an `organizationId` field is rejected. Browser code never receives the service-role key or a raw Supabase client.

There is no login in this ticket. Demo people are not `auth.users`.

## Architecture

```
Agent  →  Tool  →  Service  →  Database
```

| Layer | Location | This ticket |
| --- | --- | --- |
| Agent | `src/agents/` | Not implemented. |
| Tool | `src/lib/tools/` | Not implemented. Future tools call services. |
| Service | `src/services/` | Organizational reads. |
| Database | Supabase | Service-role client, server-only, always filtered to the resolved organization. |

Agents must not query Supabase themselves. Row Level Security is written for signed-in members, and this demo has no signed-in member. The service-role client bypasses RLS. That is safe only while the service layer chooses the organization and checks that a person, group, goal, or initiative belongs to it. A tool that embedded a query would skip those checks. A copied "agent context" object would drift from the database.

Business rules stay in services. React components do not import the service-role client.

## Services

Import them from `src/services/` on the server.

| Area | Functions | What they answer |
| --- | --- | --- |
| Context | `getDemoOrganizationContext`, `getOrganizationContext` | Which organization is in force. |
| Organization | `getOrganizationDetails`, `getOrganizationOverview`, `getOrganizationStatistics` | Name, purpose, and counts. |
| Members | `listOrganizationMembers`, `getMember`, `getMemberProfile`, `searchMembersByName`, `filterMembersByGroup`, `filterMembersByOrganizationalRole`, `filterMembersByExpertise` | Who is in the club, and one person's combined profile. |
| Graph | `getRelationshipsForPerson`, `getImmediateNetwork`, `getConnectionsByRelationshipType`, `findMutualConnections`, `findPeopleWithExpertise`, `findConnectionsBetweenGroups`, `identifyHighlyConnectedMembers`, `getSubgraphAroundPerson`, `getSocialGraphSummary` | Typed nodes and edges. Nodes are actors: a person today, an agent later. |
| Groups | `listGroups`, `getGroupDetails`, `getGroupMembers`, `getGroupExpertise`, `findMembersWithSkill`, `findPeopleSharingInterest`, `listOrganizationalRoles`, `listExpertiseDistribution` | Groups, jobs, and the skill catalog. |
| Availability | `getMemberAvailability`, `findMembersAvailable`, `findOverlappingAvailability`, `findMembersForEventRequirement` | Who can actually be scheduled. |
| Work | `listGoals`, `getGoalDetails`, `listInitiatives`, `getInitiativeDetails`, `listTasks`, `listOpenTasks`, `listTasksForGoal`, `listTasksForInitiative` | Goals, the initiatives under them, and tasks under either. |
| Activity | `listRecentActivities`, `listActivitiesByActor`, `listActivitiesByEntity`, `listActivitiesForPerson`, `listActivitiesForInitiative` | Recorded activity only. |
| Interaction history | `listInteractionHistory`, `listInteractionHistoryForActor`, `listInteractionHistoryForInitiative` | Organization-scoped events with source/target actors, initiative or collaboration, and a demo-history flag. |
| Snapshot | `getOrganizationalSnapshot` | One shared read for a broad question. |
| Health | `getOrganizationalContextHealth` | Whether the demo club, members, groups, graph, goals, and initiatives are readable. |

A member profile is one object: person, membership, organizational roles, groups, expertise, interests, availability, and relationships. It is not a bag of unrelated rows.

A graph result is `{ nodes, edges, truncated }`. `truncated` is true when a bound dropped nodes. Relationship reads default to `status = active`. Symmetric types (`FRIENDS_WITH`, `TRAINS_WITH`, `COLLABORATES_WITH`, `BOAT_MATES_WITH`) are stored once and reported as symmetric. `MENTORS`, `COACHES`, and `INTRODUCED_BY` keep direction.

Availability does not treat a missing row as free time. A person is available for a requested range only when a positive window covers that whole range and a negative window does not block it. `is_available = false` is a block. Null start and end mean the whole weekday. Staffing queries consider active members only. `findOverlappingAvailability` returns an empty overlap, and lists the person ids, when any named person has no availability rows at all.

`listTasks({ goalId })` returns tasks whose `goal_id` is that goal. `listTasksForGoal` also includes tasks whose `initiative_id` belongs to that goal. The seed goal is active. The introductory rowing day initiative is `planned`, so it appears in initiative lists and not in `activeInitiativeCount`.

The seed does not insert tasks. Interaction history is synthetic demo data on `activities` (and supporting `agent_runs` / collaboration rows), marked `metadata.seeded = true`. These services do not insert activity rows. A proposal is not an assignment. Simulated reviews are flagged `metadata.simulated = true`.

## Snapshot

`getOrganizationalSnapshot()` is the broad read. Focused functions stay available for a narrow question, so a small lookup does not rebuild the club.

The snapshot contains:

- organization identity
- statistics
- goals, including the initiative ids under each goal
- initiatives
- groups and member counts
- a member directory summary (id, name, status, system role, organizational roles, groups), capped at 100 people
- organizational roles and assignee counts
- expertise and interest distribution
- social graph summary: actor count, active relationships by type, and the most connected actors
- the first page of open tasks
- the latest activities

`statistics.openTaskCount` is the full count when the task list is capped. `memberDirectory.truncated` is true when the club grows past the directory cap.

There is one snapshot function. An event planner and a coordinator call it, or the smaller services, against the same tables. They do not keep private copies.

## How a future agent uses this

An agent does not see SQL. A later tool will call a service and return the typed result. Examples the layer can already answer:

- Who are the members? `listOrganizationMembers()`.
- Who is most connected? `identifyHighlyConnectedMembers()`.
- Who can help run the introductory rowing day? `findMembersForEventRequirement({ weekday: "saturday", startTime: "09:00", endTime: "11:00", skillSlug: "event-organization" })`.
- Who has event-planning experience? `findMembersWithSkill({ skillSlug: "event-organization" })`.
- Who connects the coaching team with the board? `findConnectionsBetweenGroups({ leftGroupSlug: "coaching-team", rightGroupSlug: "board-governance" })`. Shared members belong to both groups. `graph.edges` are relationships that cross the two groups.
- Who is available on Saturday morning? `findMembersAvailable({ weekday: "saturday", startTime: "09:00", endTime: "11:00" })`.
- What is the club trying to do? `listGoals()` and `listInitiatives()`, or the snapshot.
- What work is open? `listOpenTasks()`.
- What just happened? `listRecentActivities()` or `listInteractionHistory()`.
- What did a person or agent contribute to the rowing day? `listInteractionHistory({ actorId, actorType, initiativeId })`.

`getMemberProfile("c0000000-0000-4000-8000-000000000001")` is Helena Voss: Club President, on the board, with event-organization experience and a Saturday morning window.

## Health

`getOrganizationalContextHealth()` returns `ok`, `degraded`, or `unavailable`.

- `unavailable` means the demo organization could not be loaded.
- `degraded` means the organization loaded and at least one check failed.
- `ok` means the club exists, at least 50 members are readable, groups, memberships, relationships, goals, and initiatives are readable.

The report includes counts and the club name. It does not include keys, URLs, or driver errors. Those stay in the server log.

## Later: more organizations and real users

When authentication arrives:

1. Replace the body of `getOrganizationContext()` with "the signed-in member's organization," after an authorization check.
2. Keep service functions free of a caller-supplied organization id.
3. Prefer the user-scoped Supabase client for ordinary member reads, and keep the service-role client for work that RLS does not grant, such as agent-run writes.
4. Pass the same `OrganizationContext` into the existing queries.

Until that exists, every read is the demo club, server-side, scoped by the resolved id.

## Limits

- No vector index, embeddings, or response cache.
- Directory, task, activity, and graph calls are paged or capped. Defaults are 50 members, 25 tasks, 20 activities, and 50 interaction-history events. The maximum page size is 100.
- Availability matching loads the candidate members' windows for the requested weekday, then applies the time rules in the service. The candidate set is already limited to the club.
- "Highly connected" reads active relationship endpoints for the club and ranks them. That is one query at the current size of 127 edges.
- Subgraphs default to depth 1 and at most 25 nodes. Depth stops at 2.
- `person_availability` is keyed by person, not organization. The service only loads rows for people it has already confirmed as members.
