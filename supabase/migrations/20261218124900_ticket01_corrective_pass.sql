-- Ticket 01 corrective pass.
-- 1. Rename agent_executions -> agent_runs (one row per complete agent run).
-- 2. Prevent moving rows across organizations.
-- 3. Protect the last organization owner.
-- 4. Tighten approval and agent-run write policies.

-- ---------------------------------------------------------------------------
-- Rename execution history to agent_runs
-- ---------------------------------------------------------------------------

alter type public.agent_execution_status rename to agent_run_status;
alter table public.agent_executions rename to agent_runs;

alter table public.agent_runs
  rename constraint agent_executions_pkey to agent_runs_pkey;
alter table public.agent_runs
  rename constraint agent_executions_attempt_object to agent_runs_attempt_object;
alter table public.agent_runs
  rename constraint agent_executions_organization_id_fkey
  to agent_runs_organization_id_fkey;
alter table public.agent_runs
  rename constraint agent_executions_agent_id_fkey to agent_runs_agent_id_fkey;
alter table public.agent_runs
  rename constraint agent_executions_approval_id_fkey
  to agent_runs_approval_id_fkey;

alter index public.agent_executions_organization_id_idx
  rename to agent_runs_organization_id_idx;
alter index public.agent_executions_agent_id_idx
  rename to agent_runs_agent_id_idx;
alter index public.agent_executions_started_at_idx
  rename to agent_runs_started_at_idx;

alter trigger agent_executions_organization_consistency
  on public.agent_runs
  rename to agent_runs_organization_consistency;

comment on table public.agent_runs is
  'One row per complete agent run. This is not a per-tool call log. Optional tool_name records the primary tool; detailed steps may live in attempt/outcome JSON.';
comment on column public.agent_runs.tool_name is
  'Optional primary tool for this run. Individual tool calls are not stored as separate rows in the MVP.';

drop policy if exists agent_executions_insert_member on public.agent_runs;
drop policy if exists agent_executions_update_member on public.agent_runs;
alter policy agent_executions_select_member on public.agent_runs
  rename to agent_runs_select_member;

revoke insert, update, delete on table public.agent_runs from authenticated;
grant select on table public.agent_runs to authenticated;

-- ---------------------------------------------------------------------------
-- Consistency helper: follow the renamed table
-- ---------------------------------------------------------------------------

create or replace function public.enforce_organization_consistency()
returns trigger
language plpgsql
as $$
begin
  if tg_table_name = 'initiatives' and new.goal_id is not null then
    if not exists (
      select 1
      from public.goals as goal
      where goal.id = new.goal_id
        and goal.organization_id = new.organization_id
    ) then
      raise exception 'goal_id must belong to the same organization';
    end if;
  end if;

  if tg_table_name = 'tasks' then
    if new.goal_id is not null and not exists (
      select 1
      from public.goals as goal
      where goal.id = new.goal_id
        and goal.organization_id = new.organization_id
    ) then
      raise exception 'goal_id must belong to the same organization';
    end if;

    if new.initiative_id is not null and not exists (
      select 1
      from public.initiatives as initiative
      where initiative.id = new.initiative_id
        and initiative.organization_id = new.organization_id
    ) then
      raise exception 'initiative_id must belong to the same organization';
    end if;

    if new.assignee_type = 'human' and new.assignee_id is not null and not exists (
      select 1
      from public.organization_members as membership
      where membership.profile_id = new.assignee_id
        and membership.organization_id = new.organization_id
        and membership.membership_status = 'active'
    ) then
      raise exception 'human assignee must be an active organization member';
    end if;

    if new.assignee_type = 'agent' and new.assignee_id is not null and not exists (
      select 1
      from public.agents as agent
      where agent.id = new.assignee_id
        and agent.organization_id = new.organization_id
    ) then
      raise exception 'agent assignee must belong to the same organization';
    end if;

    if new.created_by_type = 'human' and new.created_by_id is not null and not exists (
      select 1
      from public.organization_members as membership
      where membership.profile_id = new.created_by_id
        and membership.organization_id = new.organization_id
    ) then
      raise exception 'human creator must belong to the organization';
    end if;

    if new.created_by_type = 'agent' and new.created_by_id is not null and not exists (
      select 1
      from public.agents as agent
      where agent.id = new.created_by_id
        and agent.organization_id = new.organization_id
    ) then
      raise exception 'agent creator must belong to the same organization';
    end if;
  end if;

  if tg_table_name = 'approvals' and new.agent_id is not null and not exists (
    select 1
    from public.agents as agent
    where agent.id = new.agent_id
      and agent.organization_id = new.organization_id
  ) then
    raise exception 'approval agent_id must belong to the same organization';
  end if;

  if tg_table_name = 'agent_runs' and not exists (
    select 1
    from public.agents as agent
    where agent.id = new.agent_id
      and agent.organization_id = new.organization_id
  ) then
    raise exception 'run agent_id must belong to the same organization';
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tenant isolation: organization_id is immutable after insert
-- ---------------------------------------------------------------------------

create or replace function public.prevent_organization_id_change()
returns trigger
language plpgsql
as $$
begin
  if new.organization_id is distinct from old.organization_id then
    raise exception 'organization_id cannot be changed';
  end if;

  return new;
end;
$$;

revoke all on function public.prevent_organization_id_change() from public;

create trigger organization_members_prevent_organization_id_change
  before update on public.organization_members
  for each row execute function public.prevent_organization_id_change();

create trigger agents_prevent_organization_id_change
  before update on public.agents
  for each row execute function public.prevent_organization_id_change();

create trigger goals_prevent_organization_id_change
  before update on public.goals
  for each row execute function public.prevent_organization_id_change();

create trigger initiatives_prevent_organization_id_change
  before update on public.initiatives
  for each row execute function public.prevent_organization_id_change();

create trigger tasks_prevent_organization_id_change
  before update on public.tasks
  for each row execute function public.prevent_organization_id_change();

create trigger approvals_prevent_organization_id_change
  before update on public.approvals
  for each row execute function public.prevent_organization_id_change();

create trigger agent_runs_prevent_organization_id_change
  before update on public.agent_runs
  for each row execute function public.prevent_organization_id_change();

create trigger activities_prevent_organization_id_change
  before update on public.activities
  for each row execute function public.prevent_organization_id_change();

-- ---------------------------------------------------------------------------
-- Membership: keep at least one active owner
-- ---------------------------------------------------------------------------

create or replace function public.protect_last_organization_owner()
returns trigger
language plpgsql
as $$
declare
  remaining_owners integer;
  target_organization_id uuid;
  target_id uuid;
begin
  if tg_op = 'DELETE' then
    target_organization_id := old.organization_id;
    target_id := old.id;

    if old.role = 'owner' and old.membership_status = 'active' then
      select count(*)
      into remaining_owners
      from public.organization_members as membership
      where membership.organization_id = target_organization_id
        and membership.role = 'owner'
        and membership.membership_status = 'active'
        and membership.id <> target_id;

      if remaining_owners = 0 then
        raise exception 'cannot remove the last organization owner';
      end if;
    end if;

    return old;
  end if;

  if old.role = 'owner'
    and old.membership_status = 'active'
    and (
      new.role is distinct from 'owner'
      or new.membership_status is distinct from 'active'
    )
  then
    select count(*)
    into remaining_owners
    from public.organization_members as membership
    where membership.organization_id = old.organization_id
      and membership.role = 'owner'
      and membership.membership_status = 'active'
      and membership.id <> old.id;

    if remaining_owners = 0 then
      raise exception 'cannot demote or deactivate the last organization owner';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.protect_last_organization_owner() from public;

create trigger organization_members_protect_last_owner
  before update or delete on public.organization_members
  for each row execute function public.protect_last_organization_owner();

-- ---------------------------------------------------------------------------
-- Approvals: members may request pending approvals; only admins decide
-- ---------------------------------------------------------------------------

drop policy if exists approvals_insert_member on public.approvals;
drop policy if exists approvals_update_member on public.approvals;

create policy approvals_insert_pending_member
  on public.approvals
  for insert
  to authenticated
  with check (
    public.is_organization_member(organization_id)
    and status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
  );

create policy approvals_update_admin
  on public.approvals
  for update
  to authenticated
  using (public.is_organization_admin(organization_id))
  with check (public.is_organization_admin(organization_id));
