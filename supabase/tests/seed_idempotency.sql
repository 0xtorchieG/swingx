begin;

select plan(12);

-- The full 50-member seed lives in supabase/seed.sql and upserts on stable ids.
-- This test checks the uniqueness contracts that make that seed re-runnable,
-- without duplicating the seed body.

insert into public.organizations (id, name, description, purpose)
values (
  'a0000000-0000-4000-8000-000000000001',
  'SwingX Rowing Club',
  'A purpose-driven club coordinating humans and agents around shared goals.',
  'Welcome prospective members and run shared on-water activities.'
)
on conflict (id) do update
set
  name = excluded.name,
  description = excluded.description,
  purpose = excluded.purpose,
  updated_at = now();

insert into public.people (
  id,
  display_name,
  first_name,
  last_name,
  bio,
  joined_at,
  membership_status,
  is_demo
)
values (
  'c0000000-0000-4000-8000-000000000001',
  'Helena Voss',
  'Helena',
  'Voss',
  'Has steered the club through two boathouse renovations and still sculls at dawn before board meetings. Members go to her when a decision needs a grown-up.',
  '2008-03-15',
  'active',
  true
)
on conflict (id) do update
set
  display_name = excluded.display_name,
  first_name = excluded.first_name,
  last_name = excluded.last_name,
  bio = excluded.bio,
  joined_at = excluded.joined_at,
  membership_status = excluded.membership_status,
  is_demo = excluded.is_demo,
  updated_at = now();

insert into public.people (
  id,
  display_name,
  first_name,
  last_name,
  bio,
  joined_at,
  membership_status,
  is_demo
)
values (
  'c0000000-0000-4000-8000-000000000001',
  'Helena Voss',
  'Helena',
  'Voss',
  'Has steered the club through two boathouse renovations and still sculls at dawn before board meetings. Members go to her when a decision needs a grown-up.',
  '2008-03-15',
  'active',
  true
)
on conflict (id) do update
set
  display_name = excluded.display_name,
  first_name = excluded.first_name,
  last_name = excluded.last_name,
  bio = excluded.bio,
  joined_at = excluded.joined_at,
  membership_status = excluded.membership_status,
  is_demo = excluded.is_demo,
  updated_at = now();

insert into public.actors (
  id,
  organization_id,
  actor_type,
  person_id
)
values (
  'c1000000-0000-4000-8000-000000000001',
  'a0000000-0000-4000-8000-000000000001',
  'human',
  'c0000000-0000-4000-8000-000000000001'
)
on conflict (id) do update
set
  organization_id = excluded.organization_id,
  actor_type = excluded.actor_type,
  person_id = excluded.person_id;

insert into public.organization_members (
  id,
  organization_id,
  person_id,
  role,
  membership_status
)
values (
  'c2000000-0000-4000-8000-000000000001',
  'a0000000-0000-4000-8000-000000000001',
  'c0000000-0000-4000-8000-000000000001',
  'member',
  'active'
)
on conflict (id) do update
set
  person_id = excluded.person_id,
  role = excluded.role,
  membership_status = excluded.membership_status;

insert into public.organization_members (
  id,
  organization_id,
  person_id,
  role,
  membership_status
)
values (
  'c2000000-0000-4000-8000-000000000001',
  'a0000000-0000-4000-8000-000000000001',
  'c0000000-0000-4000-8000-000000000001',
  'member',
  'active'
)
on conflict (id) do update
set
  person_id = excluded.person_id,
  role = excluded.role,
  membership_status = excluded.membership_status;

select is(
  (
    select count(*)::integer
    from public.people
    where id = 'c0000000-0000-4000-8000-000000000001'
  ),
  1,
  'upserting a demo person twice does not duplicate the row'
);

select is(
  (
    select count(*)::integer
    from public.organization_members
    where person_id = 'c0000000-0000-4000-8000-000000000001'
      and organization_id = 'a0000000-0000-4000-8000-000000000001'
  ),
  1,
  'upserting a membership twice does not duplicate the row'
);

select is(
  (
    select count(*)::integer
    from public.actors
    where person_id = 'c0000000-0000-4000-8000-000000000001'
      and organization_id = 'a0000000-0000-4000-8000-000000000001'
  ),
  1,
  'membership trigger does not create a second actor when one already exists'
);

select is(
  (
    select count(*)::integer
    from public.organizations
    where id = 'a0000000-0000-4000-8000-000000000001'
  ),
  1,
  'seed organization is upserted once'
);

select has_index(
  'public',
  'organization_members',
  'organization_members_organization_person_uidx',
  'each person has at most one membership per organization'
);

select has_index(
  'public',
  'actors',
  'actors_person_per_org_uidx',
  'each person is at most one actor per organization'
);

select throws_ok(
  $$
    insert into public.organization_members (
      organization_id,
      person_id,
      role,
      membership_status
    )
    values (
      'a0000000-0000-4000-8000-000000000001',
      'c0000000-0000-4000-8000-000000000001',
      'member',
      'active'
    )
  $$,
  '23505'
);

select throws_ok(
  $$
    insert into public.organization_members (
      organization_id,
      role,
      membership_status
    )
    values (
      'a0000000-0000-4000-8000-000000000001',
      'member',
      'active'
    )
  $$,
  '23514'
);

insert into public.agents (
  id,
  organization_id,
  name,
  description,
  purpose,
  agent_type,
  status,
  configuration
)
values (
  'e0000000-0000-4000-8000-000000000001',
  'a0000000-0000-4000-8000-000000000001',
  'Organization Coordinator',
  'Organizational intelligence and coordination.',
  'Understand the organization as a whole and help people coordinate around shared goals.',
  'organization-coordinator',
  'active',
  '{"definitionId":"organization-coordinator"}'::jsonb
)
on conflict (id) do update
set
  name = excluded.name,
  description = excluded.description,
  purpose = excluded.purpose,
  agent_type = excluded.agent_type,
  status = excluded.status,
  configuration = excluded.configuration,
  updated_at = now();

insert into public.agents (
  id,
  organization_id,
  name,
  description,
  purpose,
  agent_type,
  status,
  configuration
)
values (
  'e0000000-0000-4000-8000-000000000001',
  'a0000000-0000-4000-8000-000000000001',
  'Organization Coordinator',
  'Organizational intelligence and coordination.',
  'Understand the organization as a whole and help people coordinate around shared goals.',
  'organization-coordinator',
  'active',
  '{"definitionId":"organization-coordinator"}'::jsonb
)
on conflict (id) do update
set
  name = excluded.name,
  description = excluded.description,
  purpose = excluded.purpose,
  agent_type = excluded.agent_type,
  status = excluded.status,
  configuration = excluded.configuration,
  updated_at = now();

select is(
  (
    select count(*)::integer
    from public.agents
    where organization_id = 'a0000000-0000-4000-8000-000000000001'
      and id = 'e0000000-0000-4000-8000-000000000001'
  ),
  1,
  'upserting an organizational agent twice does not duplicate the row'
);

select is(
  (
    select count(*)::integer
    from public.actors
    where agent_id = 'e0000000-0000-4000-8000-000000000001'
      and organization_id = 'a0000000-0000-4000-8000-000000000001'
  ),
  1,
  'agent insert trigger does not create a second actor when the agent is upserted'
);

insert into public.activities (
  id,
  organization_id,
  actor_type,
  actor_id,
  activity_type,
  summary,
  entity_type,
  entity_id,
  metadata,
  created_at
)
values (
  'f0000000-0000-4000-8000-000000000001',
  'a0000000-0000-4000-8000-000000000001',
  'human',
  'c0000000-0000-4000-8000-000000000001',
  'initiative.opened',
  'Helena Voss opened planning for the Introductory Rowing Day.',
  'initiative',
  'a0000000-0000-4000-8000-000000000003',
  '{"seeded": true, "source": "demo_seed"}'::jsonb,
  '2026-12-02 09:15:00+00'
)
on conflict (id) do update
set
  actor_type = excluded.actor_type,
  actor_id = excluded.actor_id,
  activity_type = excluded.activity_type,
  summary = excluded.summary,
  metadata = excluded.metadata,
  created_at = excluded.created_at;

insert into public.activities (
  id,
  organization_id,
  actor_type,
  actor_id,
  activity_type,
  summary,
  entity_type,
  entity_id,
  metadata,
  created_at
)
values (
  'f0000000-0000-4000-8000-000000000001',
  'a0000000-0000-4000-8000-000000000001',
  'human',
  'c0000000-0000-4000-8000-000000000001',
  'initiative.opened',
  'Helena Voss opened planning for the Introductory Rowing Day.',
  'initiative',
  'a0000000-0000-4000-8000-000000000003',
  '{"seeded": true, "source": "demo_seed"}'::jsonb,
  '2026-12-02 09:15:00+00'
)
on conflict (id) do update
set
  actor_type = excluded.actor_type,
  actor_id = excluded.actor_id,
  activity_type = excluded.activity_type,
  summary = excluded.summary,
  metadata = excluded.metadata,
  created_at = excluded.created_at;

select is(
  (
    select count(*)::integer
    from public.activities
    where id = 'f0000000-0000-4000-8000-000000000001'
  ),
  1,
  'upserting a seeded activity twice does not duplicate the row'
);

select is(
  (
    select (metadata->>'seeded')::boolean
    from public.activities
    where id = 'f0000000-0000-4000-8000-000000000001'
  ),
  true,
  'seeded interaction history stays marked as demo data'
);

select * from finish();

rollback;
