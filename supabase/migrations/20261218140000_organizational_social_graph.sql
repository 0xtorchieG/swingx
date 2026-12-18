-- Ticket 02 — organizational social graph.
-- People are human identities. Membership is belonging. Organizational roles
-- are responsibilities, distinct from organization_members.role (system permission).
-- Actors are graph nodes so people and future agents share one relationship model.

-- ---------------------------------------------------------------------------
-- Enumerations
-- ---------------------------------------------------------------------------

create type public.skill_kind as enum ('expertise', 'interest');
create type public.proficiency_level as enum (
  'novice',
  'intermediate',
  'advanced',
  'expert'
);
create type public.weekday as enum (
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday'
);
create type public.social_relationship_type as enum (
  'FRIENDS_WITH',
  'MENTORS',
  'COACHES',
  'TRAINS_WITH',
  'COLLABORATES_WITH',
  'BOAT_MATES_WITH',
  'INTRODUCED_BY'
);
create type public.social_relationship_status as enum ('active', 'inactive');

comment on type public.organization_role is
  'System permission used by RLS (owner, admin, member). Not an organizational job such as Club President or Head Coach.';
comment on type public.social_relationship_type is
  'FRIENDS_WITH, TRAINS_WITH, COLLABORATES_WITH and BOAT_MATES_WITH are symmetric. MENTORS, COACHES and INTRODUCED_BY are directional: source mentors/coaches target; source was introduced by target.';

-- ---------------------------------------------------------------------------
-- people
-- Human identities. No email, no auth.credentials. profiles remain for future login.
-- ---------------------------------------------------------------------------

create table public.people (
  id uuid primary key default gen_random_uuid(),
  display_name text not null,
  first_name text not null,
  last_name text not null,
  bio text,
  joined_at date,
  membership_status public.membership_status not null default 'active',
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint people_display_name_not_empty check (char_length(trim(display_name)) > 0),
  constraint people_first_name_not_empty check (char_length(trim(first_name)) > 0),
  constraint people_last_name_not_empty check (char_length(trim(last_name)) > 0)
);

create trigger set_people_updated_at
  before update on public.people
  for each row execute function public.set_updated_at();

comment on table public.people is
  'Human identities in SwingX. Independent of auth.users and public.profiles. Demo members have is_demo = true and no login.';
comment on column public.people.membership_status is
  'Person-level standing used by the demo club. Canonical per-organization membership lives on organization_members.';
comment on column public.people.is_demo is
  'True for seeded fictional members. Must never represent a real person.';

-- ---------------------------------------------------------------------------
-- organization_members: person belongs to an organization
-- profile_id stays optional so a future authenticated profile can be linked.
-- ---------------------------------------------------------------------------

alter table public.organization_members
  alter column profile_id drop not null;

alter table public.organization_members
  add column person_id uuid references public.people (id) on delete cascade;

alter table public.organization_members
  add constraint organization_members_person_or_profile
  check (person_id is not null or profile_id is not null);

create unique index organization_members_organization_person_uidx
  on public.organization_members (organization_id, person_id)
  where person_id is not null;

create index organization_members_person_id_idx
  on public.organization_members (person_id);

comment on table public.organization_members is
  'A person (and optionally a future authenticated profile) belonging to an organization. role is the system permission, not an organizational job title.';
comment on column public.organization_members.person_id is
  'The organizational person. Required for demo members; unique per organization.';
comment on column public.organization_members.profile_id is
  'Optional link to an authenticated profile. Demo members have no profile.';
comment on column public.organization_members.role is
  'System permission: owner, admin, or member. Organizational jobs are stored in organizational_role_assignments.';

-- ---------------------------------------------------------------------------
-- actors
-- Organization-scoped graph nodes. A person or an agent can be an actor.
-- ---------------------------------------------------------------------------

create table public.actors (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  actor_type public.participant_type not null,
  person_id uuid references public.people (id) on delete cascade,
  agent_id uuid references public.agents (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint actors_entity_matches_type check (
    (
      actor_type = 'human'
      and person_id is not null
      and agent_id is null
    )
    or (
      actor_type = 'agent'
      and agent_id is not null
      and person_id is null
    )
  )
);

create unique index actors_person_per_org_uidx
  on public.actors (organization_id, person_id)
  where person_id is not null;

create unique index actors_agent_uidx
  on public.actors (agent_id)
  where agent_id is not null;

create index actors_organization_id_idx
  on public.actors (organization_id);

create trigger actors_prevent_organization_id_change
  before update on public.actors
  for each row execute function public.prevent_organization_id_change();

comment on table public.actors is
  'Graph nodes for an organization. Humans map through people; future AI agents map through agents. Relationships always point at actors, never at people or agents directly.';

create or replace function public.ensure_person_actor()
returns trigger
language plpgsql
as $$
begin
  if new.person_id is null then
    return new;
  end if;

  insert into public.actors (
    organization_id,
    actor_type,
    person_id
  )
  values (
    new.organization_id,
    'human',
    new.person_id
  )
  on conflict (organization_id, person_id) where person_id is not null
  do nothing;

  return new;
end;
$$;

create trigger organization_members_ensure_person_actor
  after insert or update of person_id on public.organization_members
  for each row
  when (new.person_id is not null)
  execute function public.ensure_person_actor();

create or replace function public.ensure_agent_actor()
returns trigger
language plpgsql
as $$
begin
  insert into public.actors (
    organization_id,
    actor_type,
    agent_id
  )
  values (
    new.organization_id,
    'agent',
    new.id
  )
  on conflict (agent_id) where agent_id is not null
  do nothing;

  return new;
end;
$$;

create trigger agents_ensure_actor
  after insert on public.agents
  for each row execute function public.ensure_agent_actor();

revoke all on function public.ensure_person_actor() from public;
revoke all on function public.ensure_agent_actor() from public;

-- ---------------------------------------------------------------------------
-- organizational_roles and assignments
-- ---------------------------------------------------------------------------

create table public.organizational_roles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  slug text not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint organizational_roles_name_not_empty check (char_length(trim(name)) > 0),
  constraint organizational_roles_slug_not_empty check (char_length(trim(slug)) > 0),
  constraint organizational_roles_org_slug_unique unique (organization_id, slug)
);

create trigger set_organizational_roles_updated_at
  before update on public.organizational_roles
  for each row execute function public.set_updated_at();

create trigger organizational_roles_prevent_organization_id_change
  before update on public.organizational_roles
  for each row execute function public.prevent_organization_id_change();

create index organizational_roles_organization_id_idx
  on public.organizational_roles (organization_id);

comment on table public.organizational_roles is
  'Club jobs and responsibilities such as Head Coach or Treasurer. Independent of system permissions on organization_members.';

create table public.organizational_role_assignments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  role_id uuid not null references public.organizational_roles (id) on delete cascade,
  person_id uuid not null references public.people (id) on delete cascade,
  assigned_at timestamptz not null default now(),
  constraint organizational_role_assignments_unique unique (role_id, person_id)
);

create trigger organizational_role_assignments_prevent_organization_id_change
  before update on public.organizational_role_assignments
  for each row execute function public.prevent_organization_id_change();

create index organizational_role_assignments_person_id_idx
  on public.organizational_role_assignments (person_id);
create index organizational_role_assignments_organization_id_idx
  on public.organizational_role_assignments (organization_id);

comment on table public.organizational_role_assignments is
  'A person may hold several organizational roles at once.';

-- ---------------------------------------------------------------------------
-- groups
-- ---------------------------------------------------------------------------

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  slug text not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint groups_name_not_empty check (char_length(trim(name)) > 0),
  constraint groups_slug_not_empty check (char_length(trim(slug)) > 0),
  constraint groups_org_slug_unique unique (organization_id, slug)
);

create trigger set_groups_updated_at
  before update on public.groups
  for each row execute function public.set_updated_at();

create trigger groups_prevent_organization_id_change
  before update on public.groups
  for each row execute function public.prevent_organization_id_change();

create index groups_organization_id_idx
  on public.groups (organization_id);

comment on table public.groups is
  'Named organizational groups (crews, committees, programmes). Not free-text labels.';

create table public.group_memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  person_id uuid not null references public.people (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint group_memberships_unique unique (group_id, person_id)
);

create trigger group_memberships_prevent_organization_id_change
  before update on public.group_memberships
  for each row execute function public.prevent_organization_id_change();

create index group_memberships_person_id_idx
  on public.group_memberships (person_id);
create index group_memberships_organization_id_idx
  on public.group_memberships (organization_id);

comment on table public.group_memberships is
  'A person may belong to several groups.';

-- ---------------------------------------------------------------------------
-- skills (expertise and interests) and person_skills
-- ---------------------------------------------------------------------------

create table public.skills (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  slug text not null,
  kind public.skill_kind not null,
  created_at timestamptz not null default now(),
  constraint skills_name_not_empty check (char_length(trim(name)) > 0),
  constraint skills_slug_not_empty check (char_length(trim(slug)) > 0),
  constraint skills_org_slug_unique unique (organization_id, slug)
);

create trigger skills_prevent_organization_id_change
  before update on public.skills
  for each row execute function public.prevent_organization_id_change();

create index skills_organization_kind_idx
  on public.skills (organization_id, kind);

comment on table public.skills is
  'Organization catalog of expertise and interests.';

create table public.person_skills (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  person_id uuid not null references public.people (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete cascade,
  proficiency public.proficiency_level,
  created_at timestamptz not null default now(),
  constraint person_skills_unique unique (person_id, skill_id)
);

create trigger person_skills_prevent_organization_id_change
  before update on public.person_skills
  for each row execute function public.prevent_organization_id_change();

create index person_skills_skill_id_idx
  on public.person_skills (skill_id);
create index person_skills_organization_id_idx
  on public.person_skills (organization_id);

comment on table public.person_skills is
  'Expertise and interests attached to a person. Proficiency is optional and typically used for expertise.';

-- ---------------------------------------------------------------------------
-- person_availability
-- ---------------------------------------------------------------------------

create table public.person_availability (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people (id) on delete cascade,
  weekday public.weekday not null,
  start_time time,
  end_time time,
  is_available boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  constraint person_availability_time_order check (
    start_time is null
    or end_time is null
    or end_time > start_time
  )
);

create index person_availability_person_weekday_idx
  on public.person_availability (person_id, weekday);

comment on table public.person_availability is
  'Weekly availability windows for matching people to tasks and events. Null start/end means the whole day.';

-- ---------------------------------------------------------------------------
-- social_relationships
-- ---------------------------------------------------------------------------

create table public.social_relationships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  source_actor_id uuid not null references public.actors (id) on delete cascade,
  target_actor_id uuid not null references public.actors (id) on delete cascade,
  relationship_type public.social_relationship_type not null,
  strength numeric(3, 2),
  description text,
  status public.social_relationship_status not null default 'active',
  created_at timestamptz not null default now(),
  constraint social_relationships_not_reflexive check (
    source_actor_id <> target_actor_id
  ),
  constraint social_relationships_strength_range check (
    strength is null or (strength >= 0 and strength <= 1)
  ),
  constraint social_relationships_unique unique (
    organization_id,
    source_actor_id,
    target_actor_id,
    relationship_type
  )
);

create trigger social_relationships_prevent_organization_id_change
  before update on public.social_relationships
  for each row execute function public.prevent_organization_id_change();

create index social_relationships_source_idx
  on public.social_relationships (source_actor_id);
create index social_relationships_target_idx
  on public.social_relationships (target_actor_id);
create index social_relationships_type_idx
  on public.social_relationships (organization_id, relationship_type);

comment on table public.social_relationships is
  'Directed or canonicalized-symmetric ties between organizational actors (people today, agents later).';
comment on column public.social_relationships.strength is
  'Optional 0–1 confidence or closeness. Null when unknown.';

create or replace function public.canonicalize_social_relationship()
returns trigger
language plpgsql
as $$
declare
  swapped uuid;
begin
  if new.relationship_type in (
    'FRIENDS_WITH',
    'TRAINS_WITH',
    'COLLABORATES_WITH',
    'BOAT_MATES_WITH'
  ) and new.source_actor_id > new.target_actor_id then
    swapped := new.source_actor_id;
    new.source_actor_id := new.target_actor_id;
    new.target_actor_id := swapped;
  end if;

  return new;
end;
$$;

create trigger social_relationships_canonicalize
  before insert or update on public.social_relationships
  for each row execute function public.canonicalize_social_relationship();

revoke all on function public.canonicalize_social_relationship() from public;

-- ---------------------------------------------------------------------------
-- Graph consistency: child rows stay inside the same organization
-- ---------------------------------------------------------------------------

create or replace function public.enforce_graph_organization_consistency()
returns trigger
language plpgsql
as $$
begin
  if tg_table_name = 'organizational_role_assignments' then
    if not exists (
      select 1
      from public.organizational_roles as org_role
      where org_role.id = new.role_id
        and org_role.organization_id = new.organization_id
    ) then
      raise exception 'role_id must belong to the same organization';
    end if;
  end if;

  if tg_table_name = 'group_memberships' then
    if not exists (
      select 1
      from public.groups as org_group
      where org_group.id = new.group_id
        and org_group.organization_id = new.organization_id
    ) then
      raise exception 'group_id must belong to the same organization';
    end if;
  end if;

  if tg_table_name = 'person_skills' then
    if not exists (
      select 1
      from public.skills as skill
      where skill.id = new.skill_id
        and skill.organization_id = new.organization_id
    ) then
      raise exception 'skill_id must belong to the same organization';
    end if;
  end if;

  if tg_table_name = 'social_relationships' then
    if not exists (
      select 1
      from public.actors as actor
      where actor.id = new.source_actor_id
        and actor.organization_id = new.organization_id
    ) then
      raise exception 'source_actor_id must belong to the same organization';
    end if;

    if not exists (
      select 1
      from public.actors as actor
      where actor.id = new.target_actor_id
        and actor.organization_id = new.organization_id
    ) then
      raise exception 'target_actor_id must belong to the same organization';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_graph_organization_consistency() from public;

create trigger organizational_role_assignments_organization_consistency
  before insert or update on public.organizational_role_assignments
  for each row execute function public.enforce_graph_organization_consistency();

create trigger group_memberships_organization_consistency
  before insert or update on public.group_memberships
  for each row execute function public.enforce_graph_organization_consistency();

create trigger person_skills_organization_consistency
  before insert or update on public.person_skills
  for each row execute function public.enforce_graph_organization_consistency();

create trigger social_relationships_organization_consistency
  before insert or update on public.social_relationships
  for each row execute function public.enforce_graph_organization_consistency();

-- Human task participants may now be people, not only authenticated profiles.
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
      where membership.organization_id = new.organization_id
        and membership.membership_status = 'active'
        and (
          membership.profile_id = new.assignee_id
          or membership.person_id = new.assignee_id
        )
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
      where membership.organization_id = new.organization_id
        and (
          membership.profile_id = new.created_by_id
          or membership.person_id = new.created_by_id
        )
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

-- ---------------------------------------------------------------------------
-- Grants — anon has no table access. authenticated is still constrained by RLS.
-- ---------------------------------------------------------------------------

revoke all on table public.people from anon, authenticated;
revoke all on table public.actors from anon, authenticated;
revoke all on table public.organizational_roles from anon, authenticated;
revoke all on table public.organizational_role_assignments from anon, authenticated;
revoke all on table public.groups from anon, authenticated;
revoke all on table public.group_memberships from anon, authenticated;
revoke all on table public.skills from anon, authenticated;
revoke all on table public.person_skills from anon, authenticated;
revoke all on table public.person_availability from anon, authenticated;
revoke all on table public.social_relationships from anon, authenticated;

grant select, insert, update, delete on table public.people to authenticated;
grant select, insert, update, delete on table public.actors to authenticated;
grant select, insert, update, delete on table public.organizational_roles to authenticated;
grant select, insert, update, delete on table public.organizational_role_assignments to authenticated;
grant select, insert, update, delete on table public.groups to authenticated;
grant select, insert, update, delete on table public.group_memberships to authenticated;
grant select, insert, update, delete on table public.skills to authenticated;
grant select, insert, update, delete on table public.person_skills to authenticated;
grant select, insert, update, delete on table public.person_availability to authenticated;
grant select, insert, update, delete on table public.social_relationships to authenticated;

alter table public.people enable row level security;
alter table public.actors enable row level security;
alter table public.organizational_roles enable row level security;
alter table public.organizational_role_assignments enable row level security;
alter table public.groups enable row level security;
alter table public.group_memberships enable row level security;
alter table public.skills enable row level security;
alter table public.person_skills enable row level security;
alter table public.person_availability enable row level security;
alter table public.social_relationships enable row level security;

-- people: visible to co-members; writable by admins of an organization they belong to.
create policy people_select_comember
  on public.people
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.organization_members as membership
      where membership.person_id = people.id
        and public.is_organization_member(membership.organization_id)
    )
  );

-- Inserts go through the service-role client (seed and future server services).
-- An open authenticated insert would let any login create identities.

create policy people_update_admin
  on public.people
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.organization_members as membership
      where membership.person_id = people.id
        and public.is_organization_admin(membership.organization_id)
    )
  )
  with check (
    exists (
      select 1
      from public.organization_members as membership
      where membership.person_id = people.id
        and public.is_organization_admin(membership.organization_id)
    )
  );

create policy people_delete_admin
  on public.people
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.organization_members as membership
      where membership.person_id = people.id
        and public.is_organization_admin(membership.organization_id)
    )
  );

-- person_availability follows the person.
create policy person_availability_select_comember
  on public.person_availability
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.organization_members as membership
      where membership.person_id = person_availability.person_id
        and public.is_organization_member(membership.organization_id)
    )
  );

create policy person_availability_insert_admin
  on public.person_availability
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.organization_members as membership
      where membership.person_id = person_availability.person_id
        and public.is_organization_admin(membership.organization_id)
    )
  );

create policy person_availability_update_admin
  on public.person_availability
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.organization_members as membership
      where membership.person_id = person_availability.person_id
        and public.is_organization_admin(membership.organization_id)
    )
  )
  with check (
    exists (
      select 1
      from public.organization_members as membership
      where membership.person_id = person_availability.person_id
        and public.is_organization_admin(membership.organization_id)
    )
  );

create policy person_availability_delete_admin
  on public.person_availability
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.organization_members as membership
      where membership.person_id = person_availability.person_id
        and public.is_organization_admin(membership.organization_id)
    )
  );

-- Organization-scoped graph tables: members read, admins write.
create policy actors_select_member
  on public.actors
  for select
  to authenticated
  using (public.is_organization_member(organization_id));

create policy actors_insert_admin
  on public.actors
  for insert
  to authenticated
  with check (public.is_organization_admin(organization_id));

create policy actors_update_admin
  on public.actors
  for update
  to authenticated
  using (public.is_organization_admin(organization_id))
  with check (public.is_organization_admin(organization_id));

create policy actors_delete_admin
  on public.actors
  for delete
  to authenticated
  using (public.is_organization_admin(organization_id));

create policy organizational_roles_select_member
  on public.organizational_roles
  for select
  to authenticated
  using (public.is_organization_member(organization_id));

create policy organizational_roles_insert_admin
  on public.organizational_roles
  for insert
  to authenticated
  with check (public.is_organization_admin(organization_id));

create policy organizational_roles_update_admin
  on public.organizational_roles
  for update
  to authenticated
  using (public.is_organization_admin(organization_id))
  with check (public.is_organization_admin(organization_id));

create policy organizational_roles_delete_admin
  on public.organizational_roles
  for delete
  to authenticated
  using (public.is_organization_admin(organization_id));

create policy organizational_role_assignments_select_member
  on public.organizational_role_assignments
  for select
  to authenticated
  using (public.is_organization_member(organization_id));

create policy organizational_role_assignments_insert_admin
  on public.organizational_role_assignments
  for insert
  to authenticated
  with check (public.is_organization_admin(organization_id));

create policy organizational_role_assignments_update_admin
  on public.organizational_role_assignments
  for update
  to authenticated
  using (public.is_organization_admin(organization_id))
  with check (public.is_organization_admin(organization_id));

create policy organizational_role_assignments_delete_admin
  on public.organizational_role_assignments
  for delete
  to authenticated
  using (public.is_organization_admin(organization_id));

create policy groups_select_member
  on public.groups
  for select
  to authenticated
  using (public.is_organization_member(organization_id));

create policy groups_insert_admin
  on public.groups
  for insert
  to authenticated
  with check (public.is_organization_admin(organization_id));

create policy groups_update_admin
  on public.groups
  for update
  to authenticated
  using (public.is_organization_admin(organization_id))
  with check (public.is_organization_admin(organization_id));

create policy groups_delete_admin
  on public.groups
  for delete
  to authenticated
  using (public.is_organization_admin(organization_id));

create policy group_memberships_select_member
  on public.group_memberships
  for select
  to authenticated
  using (public.is_organization_member(organization_id));

create policy group_memberships_insert_admin
  on public.group_memberships
  for insert
  to authenticated
  with check (public.is_organization_admin(organization_id));

create policy group_memberships_update_admin
  on public.group_memberships
  for update
  to authenticated
  using (public.is_organization_admin(organization_id))
  with check (public.is_organization_admin(organization_id));

create policy group_memberships_delete_admin
  on public.group_memberships
  for delete
  to authenticated
  using (public.is_organization_admin(organization_id));

create policy skills_select_member
  on public.skills
  for select
  to authenticated
  using (public.is_organization_member(organization_id));

create policy skills_insert_admin
  on public.skills
  for insert
  to authenticated
  with check (public.is_organization_admin(organization_id));

create policy skills_update_admin
  on public.skills
  for update
  to authenticated
  using (public.is_organization_admin(organization_id))
  with check (public.is_organization_admin(organization_id));

create policy skills_delete_admin
  on public.skills
  for delete
  to authenticated
  using (public.is_organization_admin(organization_id));

create policy person_skills_select_member
  on public.person_skills
  for select
  to authenticated
  using (public.is_organization_member(organization_id));

create policy person_skills_insert_admin
  on public.person_skills
  for insert
  to authenticated
  with check (public.is_organization_admin(organization_id));

create policy person_skills_update_admin
  on public.person_skills
  for update
  to authenticated
  using (public.is_organization_admin(organization_id))
  with check (public.is_organization_admin(organization_id));

create policy person_skills_delete_admin
  on public.person_skills
  for delete
  to authenticated
  using (public.is_organization_admin(organization_id));

create policy social_relationships_select_member
  on public.social_relationships
  for select
  to authenticated
  using (public.is_organization_member(organization_id));

create policy social_relationships_insert_admin
  on public.social_relationships
  for insert
  to authenticated
  with check (public.is_organization_admin(organization_id));

create policy social_relationships_update_admin
  on public.social_relationships
  for update
  to authenticated
  using (public.is_organization_admin(organization_id))
  with check (public.is_organization_admin(organization_id));

create policy social_relationships_delete_admin
  on public.social_relationships
  for delete
  to authenticated
  using (public.is_organization_admin(organization_id));
