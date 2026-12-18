# SwingX data model

Supabase PostgreSQL is the system of record. The schema is organization-scoped and sport-agnostic. The introductory rowing day is seed data, not part of the core model.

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

## Entities

| Table | Meaning |
| --- | --- |
| `organizations` | Tenant. |
| `profiles` | Human users. Credentials stay in `auth.users`. |
| `organization_members` | Unique membership of a profile in an organization. |
| `agents` | AI participants with their own identity. No secrets in `configuration`. |
| `goals` | Shared objectives. |
| `initiatives` | Coordinated work toward a goal. |
| `tasks` | Actionable work assigned to a human member or an agent. |
| `approvals` | Explicit, auditable decisions on sensitive actions. |
| `agent_runs` | Complete agent run history. |
| `activities` | Append-mostly organizational activity log. |

`organization_id` cannot be changed after insert on organization-scoped rows.

## Authorization

Ordinary user operations use the `authenticated` role and RLS. Helpers `is_organization_member` and `is_organization_admin` are `SECURITY DEFINER` so membership checks do not recurse through RLS.

| Area | Rule |
| --- | --- |
| Cross-organization access | Members only see rows for organizations where they are **active**. |
| Membership | Owners and admins add, update, and remove members. The last active owner cannot be removed or demoted. |
| Agents | Members can read. Owners and admins create, update, and delete. |
| Approvals | Members can insert **pending** requests. Only owners and admins can decide them. Members cannot insert a pre-approved row. |
| Tasks | Members can assign work. Human assignees must be active members; agent assignees must belong to the same organization. |
| Agent runs | Members can read. Writes are service-role only. |
| Activities | Members can read and insert. There is no update or delete policy. |

### Service role

`createServiceRoleClient()` uses `SUPABASE_SERVICE_ROLE_KEY`. That client **does not enforce RLS**. It must stay server-only. Every business operation that uses it must check organization membership and permissions in `src/services/` before writing.

## Development seed

`supabase/seed.sql` upserts three rows and is safe to run more than once. It does not create members, agent runs, or activities.

| Entity | Stable id | Value |
| --- | --- | --- |
| Organization | `a0000000-0000-4000-8000-000000000001` | SwingX Rowing Club |
| Goal | `a0000000-0000-4000-8000-000000000002` | Organize an introductory rowing day |
| Initiative | `a0000000-0000-4000-8000-000000000003` | Introductory Rowing Day |

Do not run `supabase db reset` against the hosted project.
