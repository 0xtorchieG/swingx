begin;

select plan(4);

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

insert into public.goals (
  id,
  organization_id,
  title,
  description,
  status,
  priority
)
values (
  'a0000000-0000-4000-8000-000000000002',
  'a0000000-0000-4000-8000-000000000001',
  'Organize an introductory rowing day',
  'Plan and run an introductory rowing day for 20 prospective members.',
  'active',
  'high'
)
on conflict (id) do update
set
  title = excluded.title,
  description = excluded.description,
  status = excluded.status,
  priority = excluded.priority,
  updated_at = now();

insert into public.initiatives (
  id,
  organization_id,
  goal_id,
  title,
  description,
  status
)
values (
  'a0000000-0000-4000-8000-000000000003',
  'a0000000-0000-4000-8000-000000000001',
  'a0000000-0000-4000-8000-000000000002',
  'Introductory Rowing Day',
  'Coordinated workstream for the introductory rowing day.',
  'planned'
)
on conflict (id) do update
set
  goal_id = excluded.goal_id,
  title = excluded.title,
  description = excluded.description,
  status = excluded.status,
  updated_at = now();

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

insert into public.goals (
  id,
  organization_id,
  title,
  description,
  status,
  priority
)
values (
  'a0000000-0000-4000-8000-000000000002',
  'a0000000-0000-4000-8000-000000000001',
  'Organize an introductory rowing day',
  'Plan and run an introductory rowing day for 20 prospective members.',
  'active',
  'high'
)
on conflict (id) do update
set
  title = excluded.title,
  description = excluded.description,
  status = excluded.status,
  priority = excluded.priority,
  updated_at = now();

insert into public.initiatives (
  id,
  organization_id,
  goal_id,
  title,
  description,
  status
)
values (
  'a0000000-0000-4000-8000-000000000003',
  'a0000000-0000-4000-8000-000000000001',
  'a0000000-0000-4000-8000-000000000002',
  'Introductory Rowing Day',
  'Coordinated workstream for the introductory rowing day.',
  'planned'
)
on conflict (id) do update
set
  goal_id = excluded.goal_id,
  title = excluded.title,
  description = excluded.description,
  status = excluded.status,
  updated_at = now();

select is(
  (
    select count(*)::integer
    from public.organizations
    where id = 'a0000000-0000-4000-8000-000000000001'
  ),
  1,
  'seed organization is upserted once'
);

select is(
  (
    select count(*)::integer
    from public.goals
    where organization_id = 'a0000000-0000-4000-8000-000000000001'
  ),
  1,
  'seed goal is upserted once'
);

select is(
  (
    select count(*)::integer
    from public.initiatives
    where organization_id = 'a0000000-0000-4000-8000-000000000001'
  ),
  1,
  'seed initiative is upserted once'
);

select is(
  (
    select count(*)::integer
    from public.organization_members
    where organization_id = 'a0000000-0000-4000-8000-000000000001'
  ),
  0,
  'seed does not invent human members'
);

select * from finish();

rollback;
