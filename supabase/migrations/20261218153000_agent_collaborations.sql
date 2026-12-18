-- Ticket 06: shared organizational collaborations.
-- A collaboration is a coordinated multi-agent workflow around one objective.
-- It is distinct from agent_runs (one row per individual agent invocation).
-- Writes are service-role only. Members may read rows in their organization.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type public.collaboration_status as enum (
  'pending',
  'running',
  'failed',
  'completed',
  'cancelled'
);

create type public.collaboration_step_status as enum (
  'pending',
  'running',
  'completed',
  'failed',
  'skipped'
);

create type public.collaboration_work_item_status as enum (
  'proposed'
);

-- ---------------------------------------------------------------------------
-- collaborations
-- ---------------------------------------------------------------------------

create table public.collaborations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  initiative_id uuid references public.initiatives (id) on delete set null,
  workflow_id text not null,
  objective text not null,
  status public.collaboration_status not null default 'pending',
  participating_agent_ids text[] not null,
  current_step_key text,
  final_result jsonb,
  error_message text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint collaborations_workflow_id_not_empty
    check (char_length(trim(workflow_id)) > 0),
  constraint collaborations_objective_not_empty
    check (char_length(trim(objective)) > 0),
  constraint collaborations_final_result_object
    check (final_result is null or jsonb_typeof(final_result) = 'object')
);

create trigger collaborations_set_updated_at
  before update on public.collaborations
  for each row execute function public.set_updated_at();

create trigger collaborations_prevent_organization_id_change
  before update on public.collaborations
  for each row execute function public.prevent_organization_id_change();

create index collaborations_organization_id_idx
  on public.collaborations (organization_id);

create index collaborations_created_at_idx
  on public.collaborations (organization_id, created_at desc);

comment on table public.collaborations is
  'One coordinated multi-agent workflow around a shared organizational objective. Distinct from agent_runs.';

-- ---------------------------------------------------------------------------
-- collaboration_steps
-- ---------------------------------------------------------------------------

create table public.collaboration_steps (
  id uuid primary key default gen_random_uuid(),
  collaboration_id uuid not null references public.collaborations (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  step_key text not null,
  step_index integer not null,
  title text not null,
  agent_definition_id text not null,
  agent_run_id uuid references public.agent_runs (id) on delete set null,
  status public.collaboration_step_status not null default 'pending',
  input jsonb,
  response_text text,
  tool_activity jsonb not null default '[]'::jsonb,
  error_message text,
  attempt_count integer not null default 0,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint collaboration_steps_key_not_empty
    check (char_length(trim(step_key)) > 0),
  constraint collaboration_steps_index_nonnegative
    check (step_index >= 0),
  constraint collaboration_steps_attempt_nonnegative
    check (attempt_count >= 0),
  constraint collaboration_steps_unique_key
    unique (collaboration_id, step_key),
  constraint collaboration_steps_input_object
    check (input is null or jsonb_typeof(input) = 'object'),
  constraint collaboration_steps_tool_activity_array
    check (jsonb_typeof(tool_activity) = 'array')
);

create trigger collaboration_steps_set_updated_at
  before update on public.collaboration_steps
  for each row execute function public.set_updated_at();

create trigger collaboration_steps_prevent_organization_id_change
  before update on public.collaboration_steps
  for each row execute function public.prevent_organization_id_change();

create index collaboration_steps_collaboration_id_idx
  on public.collaboration_steps (collaboration_id, step_index);

create index collaboration_steps_organization_id_idx
  on public.collaboration_steps (organization_id);

comment on table public.collaboration_steps is
  'Ordered execution steps of a collaboration. Each completed step may link to one agent_runs row.';

-- ---------------------------------------------------------------------------
-- collaboration_artifacts
-- ---------------------------------------------------------------------------

create table public.collaboration_artifacts (
  id uuid primary key default gen_random_uuid(),
  collaboration_id uuid not null references public.collaborations (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  step_id uuid not null references public.collaboration_steps (id) on delete cascade,
  artifact_type text not null,
  contributing_agent_id text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint collaboration_artifacts_type_not_empty
    check (char_length(trim(artifact_type)) > 0),
  constraint collaboration_artifacts_payload_object
    check (jsonb_typeof(payload) = 'object'),
  constraint collaboration_artifacts_unique_type
    unique (collaboration_id, artifact_type)
);

create trigger collaboration_artifacts_set_updated_at
  before update on public.collaboration_artifacts
  for each row execute function public.set_updated_at();

create trigger collaboration_artifacts_prevent_organization_id_change
  before update on public.collaboration_artifacts
  for each row execute function public.prevent_organization_id_change();

create index collaboration_artifacts_collaboration_id_idx
  on public.collaboration_artifacts (collaboration_id);

comment on table public.collaboration_artifacts is
  'Typed shared work products of a collaboration. Retrying a step replaces the artifact of the same type.';

-- ---------------------------------------------------------------------------
-- collaboration_work_items
-- ---------------------------------------------------------------------------

create table public.collaboration_work_items (
  id uuid primary key default gen_random_uuid(),
  collaboration_id uuid not null references public.collaborations (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  step_id uuid references public.collaboration_steps (id) on delete set null,
  title text not null,
  description text not null,
  suggested_person_name text,
  suggested_agent_definition_id text,
  rationale text not null,
  dependencies text[] not null default '{}',
  status public.collaboration_work_item_status not null default 'proposed',
  created_at timestamptz not null default now(),
  constraint collaboration_work_items_title_not_empty
    check (char_length(trim(title)) > 0),
  constraint collaboration_work_items_status_proposed
    check (status = 'proposed')
);

create trigger collaboration_work_items_prevent_organization_id_change
  before update on public.collaboration_work_items
  for each row execute function public.prevent_organization_id_change();

create index collaboration_work_items_collaboration_id_idx
  on public.collaboration_work_items (collaboration_id);

comment on table public.collaboration_work_items is
  'Proposed work derived from a collaboration. Not organizational tasks. Ticket 07 will introduce approval.';

-- ---------------------------------------------------------------------------
-- Organization isolation for child rows
-- ---------------------------------------------------------------------------

create or replace function public.enforce_collaboration_organization_consistency()
returns trigger
language plpgsql
as $$
begin
  if tg_table_name = 'collaborations' then
    if new.initiative_id is not null and not exists (
      select 1
      from public.initiatives as initiative
      where initiative.id = new.initiative_id
        and initiative.organization_id = new.organization_id
    ) then
      raise exception 'initiative_id must belong to the same organization';
    end if;
  end if;

  if tg_table_name in (
    'collaboration_steps',
    'collaboration_artifacts',
    'collaboration_work_items'
  ) then
    if not exists (
      select 1
      from public.collaborations as collaboration
      where collaboration.id = new.collaboration_id
        and collaboration.organization_id = new.organization_id
    ) then
      raise exception 'collaboration_id must belong to the same organization';
    end if;
  end if;

  if tg_table_name in ('collaboration_artifacts', 'collaboration_work_items') then
    if new.step_id is not null and not exists (
      select 1
      from public.collaboration_steps as step
      where step.id = new.step_id
        and step.organization_id = new.organization_id
        and step.collaboration_id = new.collaboration_id
    ) then
      raise exception 'step_id must belong to the same collaboration and organization';
    end if;
  end if;

  if tg_table_name = 'collaboration_steps' then
    if new.agent_run_id is not null and not exists (
      select 1
      from public.agent_runs as run
      where run.id = new.agent_run_id
        and run.organization_id = new.organization_id
    ) then
      raise exception 'agent_run_id must belong to the same organization';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_collaboration_organization_consistency() from public;

create trigger collaborations_organization_consistency
  before insert or update on public.collaborations
  for each row execute function public.enforce_collaboration_organization_consistency();

create trigger collaboration_steps_organization_consistency
  before insert or update on public.collaboration_steps
  for each row execute function public.enforce_collaboration_organization_consistency();

create trigger collaboration_artifacts_organization_consistency
  before insert or update on public.collaboration_artifacts
  for each row execute function public.enforce_collaboration_organization_consistency();

create trigger collaboration_work_items_organization_consistency
  before insert or update on public.collaboration_work_items
  for each row execute function public.enforce_collaboration_organization_consistency();

-- ---------------------------------------------------------------------------
-- RLS — members may read; writes are service-role only
-- ---------------------------------------------------------------------------

revoke all on table public.collaborations from anon, authenticated;
revoke all on table public.collaboration_steps from anon, authenticated;
revoke all on table public.collaboration_artifacts from anon, authenticated;
revoke all on table public.collaboration_work_items from anon, authenticated;

grant select on table public.collaborations to authenticated;
grant select on table public.collaboration_steps to authenticated;
grant select on table public.collaboration_artifacts to authenticated;
grant select on table public.collaboration_work_items to authenticated;

alter table public.collaborations enable row level security;
alter table public.collaboration_steps enable row level security;
alter table public.collaboration_artifacts enable row level security;
alter table public.collaboration_work_items enable row level security;

create policy collaborations_select_member
  on public.collaborations
  for select
  to authenticated
  using (public.is_organization_member(organization_id));

create policy collaboration_steps_select_member
  on public.collaboration_steps
  for select
  to authenticated
  using (public.is_organization_member(organization_id));

create policy collaboration_artifacts_select_member
  on public.collaboration_artifacts
  for select
  to authenticated
  using (public.is_organization_member(organization_id));

create policy collaboration_work_items_select_member
  on public.collaboration_work_items
  for select
  to authenticated
  using (public.is_organization_member(organization_id));
