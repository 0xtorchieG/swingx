-- Development seed for the introductory-rowing-day demonstration.
-- Safe to run repeatedly: rows use stable primary keys and upsert on id.
-- Does not create human members, agent runs, or activity history.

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
