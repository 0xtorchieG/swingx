# SwingX data model

Supabase PostgreSQL is the system of record. The schema is organization-scoped and sport-agnostic. The introductory rowing day and the 50-member club are seed data, not part of the core model.

## Agent runs

Ticket 01 originally specified `agent_runs`. The first implementation used `agent_executions`.

That table mixed two ideas:

- A **complete agent run**: one invocation of an agent, with status, timestamps, attempt, outcome, and whether approval was required.
- An **individual tool execution**: a singular `tool_name` and a comment that described “tool use”.

**MVP decision:** one table, `agent_runs`. One row is one complete agent run.

- Do not add a child table for per-tool calls.
- `tool_name` is optional and records the primary tool if the run used one.
- Detailed tool steps may be stored later in `attempt` / `outcome` JSON if a later ticket needs them.
- Members can **read** runs in their organization. Inserts and updates are not granted to `authenticated`; agent run writes go through server-side services using the service-role client, which **bypasses RLS** and must authorize explicitly.

## People, profiles and memberships

These are three different concepts.

| Concept | Table | Meaning |
| --- | --- | --- |
| Person | `people` | A human identity in the organization. Has a name, bio, join date and demo flag. **No email, no password, no `auth.users` row.** |
| Profile | `profiles` | An authenticated app user. Primary key matches `auth.users`. Unused by the demo club; kept for a future login. |
| Membership | `organization_members` | The fact that a person (and optionally a profile) belongs to an organization. |

Demo members are rows in `people` with `is_demo = true`, linked to SwingX Rowing Club through `organization_members.person_id`. `profile_id` is **nullable**. Membership no longer requires an authenticated profile.

A person has at most one membership per organization (`unique (organization_id, person_id)` where `person_id` is present). A future authenticated profile can be attached to that membership without creating a second row.

`people.membership_status` is a convenience copy of club standing for the demo. The canonical per-organization status is `organization_members.membership_status`.

## Organizational roles versus system permissions

`organization_members.role` is a **system permission** used by RLS: `owner`, `admin`, or `member`. It answers “what may this principal do in the app?”

Organizational jobs live in `organizational_roles` and `organizational_role_assignments`. They answer “what is this person responsible for in the club?”

A person can be Club President, Head Coach and Event Organizer at the same time. All 50 demo members have the system permission `member`. Officers still get their jobs through role assignments.

## Social graph and the actor abstraction

The graph is a network of **actors**, not a contact list of people.

```
people  ──person_id──►  actors  ◄──agent_id──  agents
                           │
                           ▼
                  social_relationships
```

- `actors` are organization-scoped graph nodes.
- `actor_type` reuses `participant_type`: `human` or `agent`.
- A human actor points at `people`. An agent actor points at `agents`.
- `social_relationships` always references `source_actor_id` and `target_actor_id`.

Agents are not seeded in this ticket. Inserting an `agents` row automatically creates an actor (`agents_ensure_actor`). Inserting a membership with `person_id` creates a human actor if one does not already exist (`organization_members_ensure_person_actor`). Future agents can therefore have relationships with people, support groups, and appear in the same graph queries without a redesign.

### Relationship semantics

| Type | Direction | Meaning |
| --- | --- | --- |
| `FRIENDS_WITH` | Symmetric | Social tie. Stored with `source_actor_id < target_actor_id`. |
| `TRAINS_WITH` | Symmetric | Regular training partners. |
| `COLLABORATES_WITH` | Symmetric | Working together on club operations or events. |
| `BOAT_MATES_WITH` | Symmetric | Regular crew / boat pairing. |
| `MENTORS` | Directional | Source mentors target. |
| `COACHES` | Directional | Source coaches target. |
| `INTRODUCED_BY` | Directional | Source was introduced to the club by target. |

Optional `strength` is 0–1 closeness or confidence. `status` is `active` or `inactive`.

Relationships are seeded from roles, groups and biographies, not at random. The demo graph is a single connected component with a few hubs (head coach, event organizer, youth coordinator, recreational social core, president) and some sparsely connected members.

## Groups, expertise, interests and availability

| Table | Meaning |
| --- | --- |
| `groups` | Named organizational entities (Board, Coaching Team, squads, Youth Program, Events, Equipment & Safety). |
| `group_memberships` | A person may belong to several groups. Bridges (for example a coach who also sits on the board) connect otherwise separate clusters. |
| `skills` | Organization catalog. `kind` is `expertise` or `interest`. |
| `person_skills` | Many skills per person. `proficiency` (`novice` … `expert`) is used for expertise and left null for interests. |
| `person_availability` | Weekday plus optional time range and notes. Null start/end means the whole day. `is_available = false` records unavailability (injury, travel). |

## Entities

| Table | Meaning |
| --- | --- |
| `organizations` | Tenant. |
| `people` | Human identities. Independent of authentication. |
| `profiles` | Authenticated app users. Credentials stay in `auth.users`. |
| `organization_members` | Unique membership of a person (optional profile) in an organization. `role` is the system permission. |
| `organizational_roles` | Club jobs such as Treasurer or Head Coach. |
| `organizational_role_assignments` | People holding those jobs. Multiple assignments per person are allowed. |
| `groups` / `group_memberships` | Organizational groups and their members. |
| `skills` / `person_skills` | Expertise and interests. |
| `person_availability` | Weekly availability windows. |
| `actors` | Graph nodes for people and future agents. |
| `social_relationships` | Typed ties between actors. |
| `agents` | AI participants with their own identity. No secrets in `configuration`. |
| `goals` | Shared objectives. |
| `initiatives` | Coordinated work toward a goal. |
| `tasks` | Actionable work assigned to a human member or an agent. Human assignees may be a `person_id` or a `profile_id`. |
| `approvals` | Explicit, auditable decisions on sensitive actions. |
| `agent_runs` | Complete agent run history. One individual agent invocation. |
| `collaborations` | Coordinated multi-agent workflow around one objective. Distinct from `agent_runs`. |
| `collaboration_steps` | Ordered execution steps of a collaboration. May link to one `agent_runs` row. |
| `collaboration_artifacts` | Typed shared work products (brief, event plan, draft, consolidated plan). |
| `collaboration_work_items` | Proposed work only. Not organizational tasks. |
| `activities` | Append-mostly organizational activity log. |

`organization_id` cannot be changed after insert on organization-scoped rows.

## Authorization

Ordinary user operations use the `authenticated` role and RLS. Helpers `is_organization_member` and `is_organization_admin` are `SECURITY DEFINER` so membership checks do not recurse through RLS.

Membership checks still use `organization_members.profile_id = auth.uid()`. Demo people have no profile, so they cannot authenticate. That is intentional: this demo has no login. Server-side services use the service-role client.

| Area | Rule |
| --- | --- |
| Cross-organization access | Members only see rows for organizations where they are **active**. |
| Membership | Owners and admins add, update, and remove members. The last active owner cannot be removed or demoted. |
| People | Co-members can read. Updates and deletes require an organization admin. Inserts are service-role only (seed and future server services). |
| Graph tables (`actors`, groups, roles, skills, relationships, …) | Members can read. Owners and admins write. |
| Agents | Members can read. Owners and admins create, update, and delete. Creating an agent also creates an actor. |
| Approvals | Members can insert **pending** requests. Only owners and admins can decide them. Members cannot insert a pre-approved row. |
| Tasks | Members can assign work. Human assignees must be active members (by `person_id` or `profile_id`); agent assignees must belong to the same organization. |
| Agent runs | Members can read. Writes are service-role only. |
| Collaborations | Members can read. Writes are service-role only. Child tables (steps, artifacts, proposed work items) follow the same rule. |
| Activities | Members can read and insert. There is no update or delete policy. |

### Service role

`createServiceRoleClient()` uses `SUPABASE_SERVICE_ROLE_KEY`. That client **does not enforce RLS**. It must stay server-only. Every business operation that uses it must check organization membership and permissions in `src/services/` before writing.

The demo seed is applied in the Supabase SQL Editor as a privileged role. It does not grant `anon` any table access and does not weaken RLS.

## Development seed

`supabase/seed.sql` is generated from `scripts/generate-graph-seed.mjs` (graph, people, agents) plus `scripts/generate-interaction-history-seed.mjs` (Ticket 10 demo history). It is safe to run more than once. It upserts on stable primary keys. It does not create Auth users or profiles. Interaction events, agent runs and one completed demo collaboration are synthetic history, marked in metadata or in the collaboration objective. They do not change social relationships, create tasks, send messages, or record live approvals.

| Entity | Stable id | Value |
| --- | --- | --- |
| Organization | `a0000000-0000-4000-8000-000000000001` | SwingX Rowing Club |
| Goal | `a0000000-0000-4000-8000-000000000002` | Organize an introductory rowing day |
| Initiative | `a0000000-0000-4000-8000-000000000003` | Introductory Rowing Day |
| People | `c0000000-0000-4000-8000-000000000001` … `050` | 50 fictional members |
| Actors | `c1000000-0000-4000-8000-000000000001` … `050` | One human actor per demo person |
| Memberships | `c2000000-0000-4000-8000-000000000001` … `050` | All system role `member` |
| Activities | `f0000000-0000-4000-8000-000000000001` … `045` | Seeded demo interaction history |
| Agent runs | `f2000000-0000-4000-8000-000000000001` … `004` | Four succeeded demo runs |
| Collaboration | `f3000000-0000-4000-8000-000000000001` | Completed introductory-rowing-day demo pass |

All 50 people are members of SwingX Rowing Club. Two are inactive for the season (Hana Kim, Martin Shaw). The rest are active.

Do not run `supabase db reset` against the hosted project.

## Shared organizational context

`src/services/` reads this schema for the server-configured demo club. The service layer, the unified snapshot, and the rule that agents go through tools and services are documented in `docs/ORGANIZATIONAL_CONTEXT.md`.

Services never take an organization id from a caller. They resolve SwingX Rowing Club on the server and add `organization_id` to every query. `person_availability` has no `organization_id`; availability queries are limited to person ids that belong to that club.
