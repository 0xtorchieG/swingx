-- PL/pgSQL plans each IF condition as one expression and resolves NEW fields
-- while doing so. A condition such as
--   tg_table_name = 'approvals' and new.agent_id is not null
-- fails on initiatives and tasks, which have no agent_id. The same happens
-- for new.goal_id on approvals and agent_runs.
-- Nest each table check so a field is referenced only after the table matches.
-- The checks and exception messages are unchanged.

create or replace function public.enforce_organization_consistency()
returns trigger
language plpgsql
as $$
begin
  if tg_table_name = 'initiatives' then
    if new.goal_id is not null and not exists (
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

  if tg_table_name = 'approvals' then
    if new.agent_id is not null and not exists (
      select 1
      from public.agents as agent
      where agent.id = new.agent_id
        and agent.organization_id = new.organization_id
    ) then
      raise exception 'approval agent_id must belong to the same organization';
    end if;
  end if;

  if tg_table_name = 'agent_runs' then
    if not exists (
      select 1
      from public.agents as agent
      where agent.id = new.agent_id
        and agent.organization_id = new.organization_id
    ) then
      raise exception 'run agent_id must belong to the same organization';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_organization_consistency() from public;
