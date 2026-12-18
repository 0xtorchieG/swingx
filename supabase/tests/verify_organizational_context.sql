-- Ticket 03 data checks for the Supabase SQL Editor.
-- Run after the social-graph migration and after seed.sql.
-- These queries do not execute the TypeScript services. Expected values
-- describe the seeded SwingX Rowing Club that those services read.

-- 1. Demo organization.
-- Expected: name = SwingX Rowing Club
select id, name
from public.organizations
where id = 'a0000000-0000-4000-8000-000000000001';

-- 2. Membership counts for that organization only.
-- Expected: members = 50, active = 48, inactive = 2, invited = 0
select
  count(*) as members,
  count(*) filter (where membership_status = 'active') as active,
  count(*) filter (where membership_status = 'inactive') as inactive,
  count(*) filter (where membership_status = 'invited') as invited
from public.organization_members
where organization_id = 'a0000000-0000-4000-8000-000000000001'
  and person_id is not null;

-- 3. Groups, roles, and active relationships.
-- Expected: groups = 7, roles = 12, assignments = 17, active_relationships = 127
select
  (select count(*) from public.groups where organization_id = 'a0000000-0000-4000-8000-000000000001') as groups,
  (select count(*) from public.organizational_roles where organization_id = 'a0000000-0000-4000-8000-000000000001') as roles,
  (select count(*) from public.organizational_role_assignments where organization_id = 'a0000000-0000-4000-8000-000000000001') as assignments,
  (select count(*) from public.social_relationships where organization_id = 'a0000000-0000-4000-8000-000000000001' and status = 'active') as active_relationships;

-- 4. Helena Voss is president, on the board, and has event-organization experience.
-- Expected: one row, role_slug = club-president, group_slug = board-governance, skill_slug = event-organization
select
  person.display_name,
  org_role.slug as role_slug,
  org_group.slug as group_slug,
  skill.slug as skill_slug
from public.people as person
join public.organizational_role_assignments as assignment
  on assignment.person_id = person.id
join public.organizational_roles as org_role
  on org_role.id = assignment.role_id
join public.group_memberships as membership
  on membership.person_id = person.id
join public.groups as org_group
  on org_group.id = membership.group_id
join public.person_skills as person_skill
  on person_skill.person_id = person.id
join public.skills as skill
  on skill.id = person_skill.skill_id
where person.id = 'c0000000-0000-4000-8000-000000000001'
  and assignment.organization_id = 'a0000000-0000-4000-8000-000000000001'
  and org_role.slug = 'club-president'
  and org_group.slug = 'board-governance'
  and skill.slug = 'event-organization';

-- 5. Saturday availability. Helena is free 07:00-12:00. Hana is explicitly not free.
-- Expected: helena_available = true, hana_available = false
select
  person.display_name,
  availability.is_available,
  availability.start_time,
  availability.end_time
from public.person_availability as availability
join public.people as person on person.id = availability.person_id
join public.organization_members as membership
  on membership.person_id = person.id
 and membership.organization_id = 'a0000000-0000-4000-8000-000000000001'
where availability.weekday = 'saturday'
  and person.id in (
    'c0000000-0000-4000-8000-000000000001',
    'c0000000-0000-4000-8000-000000000031'
  )
order by person.display_name;

-- 6. People with no availability rows are not "free". The service omits them.
-- Expected: a count. The seed may be 0. A positive count must still be treated as unknown, not available.
select count(*) as people_without_availability
from public.organization_members as membership
where membership.organization_id = 'a0000000-0000-4000-8000-000000000001'
  and membership.person_id is not null
  and not exists (
    select 1
    from public.person_availability as availability
    where availability.person_id = membership.person_id
  );

-- 7. Goal and initiative stay linked inside the demo organization.
-- Expected: goal_status = active, initiative_status = planned, same_organization = true
select
  goal.title as goal_title,
  goal.status as goal_status,
  initiative.title as initiative_title,
  initiative.status as initiative_status,
  goal.organization_id = initiative.organization_id as same_organization
from public.goals as goal
join public.initiatives as initiative on initiative.goal_id = goal.id
where goal.id = 'a0000000-0000-4000-8000-000000000002'
  and initiative.id = 'a0000000-0000-4000-8000-000000000003';

-- 8. Every active relationship endpoint is an actor in the same organization.
-- Expected: off_org_endpoints = 0
select count(*) as off_org_endpoints
from public.social_relationships as relationship
join public.actors as source on source.id = relationship.source_actor_id
join public.actors as target on target.id = relationship.target_actor_id
where relationship.organization_id = 'a0000000-0000-4000-8000-000000000001'
  and (
    source.organization_id <> relationship.organization_id
    or target.organization_id <> relationship.organization_id
  );

-- 9. Tasks stay empty. Activities are Ticket 10 demo history, all seeded.
-- Expected: tasks = 0, activities >= 45, seeded_activities = activities
select
  (select count(*) from public.tasks where organization_id = 'a0000000-0000-4000-8000-000000000001') as tasks,
  (select count(*) from public.activities where organization_id = 'a0000000-0000-4000-8000-000000000001') as activities,
  (select count(*) from public.activities
    where organization_id = 'a0000000-0000-4000-8000-000000000001'
      and metadata @> '{"seeded": true}'::jsonb) as seeded_activities;
