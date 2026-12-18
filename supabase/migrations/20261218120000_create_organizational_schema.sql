-- SwingX organizational data model.
-- Domain tables are organization-scoped and sport-agnostic.

-- ---------------------------------------------------------------------------
-- Enumerations
-- ---------------------------------------------------------------------------

create type public.organization_role as enum ('owner', 'admin', 'member');
create type public.membership_status as enum ('invited', 'active', 'inactive');
create type public.agent_status as enum ('active', 'inactive', 'paused');
create type public.goal_status as enum ('draft', 'active', 'completed', 'cancelled');
create type public.priority_level as enum ('low', 'medium', 'high', 'urgent');
create type public.initiative_status as enum (
  'draft',
  'planned',
  'active',
  'completed',
  'cancelled'
);
create type public.task_status as enum (
  'todo',
  'in_progress',
  'blocked',
  'completed',
  'cancelled'
);
create type public.participant_type as enum ('human', 'agent');
create type public.approval_status as enum (
  'pending',
  'approved',
  'rejected',
  'cancelled'
);
create type public.agent_execution_status as enum (
  'queued',
  'running',
  'succeeded',
  'failed',
  'awaiting_approval',
  'cancelled'
);

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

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

  if tg_table_name = 'agent_executions' and not exists (
    select 1
    from public.agents as agent
    where agent.id = new.agent_id
      and agent.organization_id = new.organization_id
  ) then
    raise exception 'execution agent_id must belong to the same organization';
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- organizations
-- ---------------------------------------------------------------------------

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  purpose text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint organizations_name_not_empty check (char_length(trim(name)) > 0)
);

create trigger set_organizations_updated_at
  before update on public.organizations
  for each row execute function public.set_updated_at();

comment on table public.organizations is
  'Organizations using SwingX. Domain is generic; do not encode sport-specific concepts here.';

-- ---------------------------------------------------------------------------
-- profiles
-- Authenticated humans. Credentials stay in auth.users.
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_display_name_not_empty check (char_length(trim(display_name)) > 0)
);

create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

comment on table public.profiles is
  'Human user profiles. Authentication credentials are not stored here.';

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'display_name', ''),
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      nullif(split_part(new.email, '@', 1), ''),
      'Member'
    ),
    nullif(new.raw_user_meta_data ->> 'avatar_url', '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- organization_members
-- ---------------------------------------------------------------------------

create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  role public.organization_role not null default 'member',
  membership_status public.membership_status not null default 'active',
  created_at timestamptz not null default now(),
  constraint organization_members_unique_membership unique (organization_id, profile_id)
);

create index organization_members_organization_id_idx
  on public.organization_members (organization_id);
create index organization_members_profile_id_idx
  on public.organization_members (profile_id);

comment on table public.organization_members is
  'Join table connecting human profiles to organizations. A profile may belong to multiple organizations.';

create or replace function public.handle_new_organization()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null then
    insert into public.organization_members (
      organization_id,
      profile_id,
      role,
      membership_status
    )
    values (
      new.id,
      auth.uid(),
      'owner',
      'active'
    );
  end if;

  return new;
end;
$$;

create trigger on_organization_created
  after insert on public.organizations
  for each row execute function public.handle_new_organization();

-- ---------------------------------------------------------------------------
-- agents
-- ---------------------------------------------------------------------------

create table public.agents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  description text,
  purpose text,
  agent_type text not null,
  status public.agent_status not null default 'active',
  configuration jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint agents_name_not_empty check (char_length(trim(name)) > 0),
  constraint agents_type_not_empty check (char_length(trim(agent_type)) > 0),
  constraint agents_configuration_object check (jsonb_typeof(configuration) = 'object'),
  constraint agents_configuration_no_secrets check (
    not (
      configuration ?| array[
        'api_key',
        'apiKey',
        'API_KEY',
        'secret',
        'password',
        'token',
        'xai_api_key',
        'XAI_API_KEY',
        'service_role_key',
        'serviceRoleKey'
      ]
    )
  )
);

create trigger set_agents_updated_at
  before update on public.agents
  for each row execute function public.set_updated_at();

create index agents_organization_id_idx
  on public.agents (organization_id);

comment on table public.agents is
  'AI agents participating in an organization, each with a distinct identity.';
comment on column public.agents.configuration is
  'Non-secret agent settings. API keys and credentials must not be stored here.';

-- ---------------------------------------------------------------------------
-- goals
-- ---------------------------------------------------------------------------

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  title text not null,
  description text,
  status public.goal_status not null default 'draft',
  priority public.priority_level not null default 'medium',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint goals_title_not_empty check (char_length(trim(title)) > 0)
);

create trigger set_goals_updated_at
  before update on public.goals
  for each row execute function public.set_updated_at();

create index goals_organization_id_idx
  on public.goals (organization_id);

comment on table public.goals is
  'Shared organizational objectives.';

-- ---------------------------------------------------------------------------
-- initiatives
-- ---------------------------------------------------------------------------

create table public.initiatives (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  goal_id uuid references public.goals (id) on delete set null,
  title text not null,
  description text,
  status public.initiative_status not null default 'draft',
  start_date date,
  target_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint initiatives_title_not_empty check (char_length(trim(title)) > 0),
  constraint initiatives_date_order check (
    start_date is null or target_date is null or target_date >= start_date
  )
);

create trigger set_initiatives_updated_at
  before update on public.initiatives
  for each row execute function public.set_updated_at();

create trigger initiatives_organization_consistency
  before insert or update on public.initiatives
  for each row execute function public.enforce_organization_consistency();

create index initiatives_organization_id_idx
  on public.initiatives (organization_id);
create index initiatives_goal_id_idx
  on public.initiatives (goal_id);

comment on table public.initiatives is
  'Coordinated work toward organizational goals.';

-- ---------------------------------------------------------------------------
-- tasks
-- ---------------------------------------------------------------------------

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  initiative_id uuid references public.initiatives (id) on delete set null,
  goal_id uuid references public.goals (id) on delete set null,
  title text not null,
  description text,
  status public.task_status not null default 'todo',
  priority public.priority_level not null default 'medium',
  assignee_type public.participant_type,
  assignee_id uuid,
  created_by_type public.participant_type,
  created_by_id uuid,
  due_date timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tasks_title_not_empty check (char_length(trim(title)) > 0),
  constraint tasks_assignee_consistency check (
    (assignee_id is null and assignee_type is null)
    or (assignee_id is not null and assignee_type is not null)
  ),
  constraint tasks_created_by_consistency check (
    (created_by_id is null and created_by_type is null)
    or (created_by_id is not null and created_by_type is not null)
  )
);

create trigger set_tasks_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

create trigger tasks_organization_consistency
  before insert or update on public.tasks
  for each row execute function public.enforce_organization_consistency();

create index tasks_organization_id_idx
  on public.tasks (organization_id);
create index tasks_initiative_id_idx
  on public.tasks (initiative_id);
create index tasks_goal_id_idx
  on public.tasks (goal_id);
create index tasks_assignee_idx
  on public.tasks (assignee_type, assignee_id);

comment on table public.tasks is
  'Actionable work that can be assigned to a human member or an AI agent.';

-- ---------------------------------------------------------------------------
-- approvals
-- ---------------------------------------------------------------------------

create table public.approvals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  agent_id uuid references public.agents (id) on delete set null,
  requested_by_type public.participant_type not null,
  requested_by_id uuid,
  action_type text not null,
  action_payload jsonb not null default '{}'::jsonb,
  status public.approval_status not null default 'pending',
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  decision_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint approvals_action_type_not_empty check (char_length(trim(action_type)) > 0),
  constraint approvals_payload_object check (jsonb_typeof(action_payload) = 'object'),
  constraint approvals_review_consistency check (
    (
      status = 'pending'
      and reviewed_by is null
      and reviewed_at is null
    )
    or (
      status in ('approved', 'rejected', 'cancelled')
    )
  )
);

create trigger set_approvals_updated_at
  before update on public.approvals
  for each row execute function public.set_updated_at();

create trigger approvals_organization_consistency
  before insert or update on public.approvals
  for each row execute function public.enforce_organization_consistency();

create index approvals_organization_id_idx
  on public.approvals (organization_id);
create index approvals_status_idx
  on public.approvals (organization_id, status);
create index approvals_agent_id_idx
  on public.approvals (agent_id);

comment on table public.approvals is
  'Explicit, auditable human approvals for sensitive agent or organizational actions.';

-- ---------------------------------------------------------------------------
-- agent_executions
-- ---------------------------------------------------------------------------

create table public.agent_executions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  agent_id uuid not null references public.agents (id) on delete cascade,
  tool_name text,
  attempt jsonb not null default '{}'::jsonb,
  outcome jsonb,
  status public.agent_execution_status not null default 'queued',
  error_message text,
  approval_required boolean not null default false,
  approval_id uuid references public.approvals (id) on delete set null,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint agent_executions_attempt_object check (jsonb_typeof(attempt) = 'object')
);

create trigger agent_executions_organization_consistency
  before insert or update on public.agent_executions
  for each row execute function public.enforce_organization_consistency();

create index agent_executions_organization_id_idx
  on public.agent_executions (organization_id);
create index agent_executions_agent_id_idx
  on public.agent_executions (agent_id);
create index agent_executions_started_at_idx
  on public.agent_executions (organization_id, started_at desc);

comment on table public.agent_executions is
  'Execution history for agent tool use, including approval requirements and outcomes.';

-- ---------------------------------------------------------------------------
-- activities
-- ---------------------------------------------------------------------------

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  actor_type public.participant_type not null,
  actor_id uuid,
  activity_type text not null,
  summary text not null,
  entity_type text,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint activities_type_not_empty check (char_length(trim(activity_type)) > 0),
  constraint activities_summary_not_empty check (char_length(trim(summary)) > 0),
  constraint activities_metadata_object check (jsonb_typeof(metadata) = 'object')
);

create index activities_organization_created_at_idx
  on public.activities (organization_id, created_at desc);
create index activities_entity_idx
  on public.activities (entity_type, entity_id);

comment on table public.activities is
  'Traceable organizational activity produced by humans or agents.';
