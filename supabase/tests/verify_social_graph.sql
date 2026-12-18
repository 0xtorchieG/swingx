-- Ticket 02 verification for the Supabase SQL Editor.
-- Run AFTER the social-graph migration and AFTER seed.sql.
-- Each query is independent. Expected results are in the comments.

-- 1. Exactly 50 demo people.
-- Expected: 50
select count(*) as demo_people
from public.people
where is_demo = true;

-- 2. Exactly 50 organization memberships for those people, all in SwingX Rowing Club.
-- Expected: 50
select count(*) as demo_memberships
from public.organization_members as membership
join public.people as person on person.id = membership.person_id
where person.is_demo = true
  and membership.organization_id = 'a0000000-0000-4000-8000-000000000001';

-- 3. All memberships for the demo org belong to SwingX Rowing Club people
--    with system permission member, and there is one membership per person.
-- Expected: org_name = SwingX Rowing Club, memberships = 50, distinct_people = 50,
--           non_member_roles = 0, duplicate_people = 0
select
  organization.name as org_name,
  count(*) as memberships,
  count(distinct membership.person_id) as distinct_people,
  count(*) filter (where membership.role <> 'member') as non_member_roles,
  count(*) - count(distinct membership.person_id) as duplicate_people
from public.organization_members as membership
join public.organizations as organization
  on organization.id = membership.organization_id
where membership.organization_id = 'a0000000-0000-4000-8000-000000000001'
  and membership.person_id is not null
group by organization.name;

-- 4. Every demo member has at least one group affiliation, and every
--    group_membership points at a real group in the same organization.
-- Expected: people_without_groups = 0, invalid_group_rows = 0, group_count = 7
select
  (
    select count(*)
    from public.people as person
    where person.is_demo = true
      and not exists (
        select 1
        from public.group_memberships as membership
        where membership.person_id = person.id
      )
  ) as people_without_groups,
  (
    select count(*)
    from public.group_memberships as membership
    left join public.groups as org_group on org_group.id = membership.group_id
    where org_group.id is null
      or org_group.organization_id <> membership.organization_id
  ) as invalid_group_rows,
  (
    select count(*)
    from public.groups
    where organization_id = 'a0000000-0000-4000-8000-000000000001'
  ) as group_count;

-- 5. All relationships reference valid actors in the same organization.
--    Expected: relationship_count = 127, invalid_actor_refs = 0, duplicate_edges = 0
select
  (select count(*) from public.social_relationships) as relationship_count,
  (
    select count(*)
    from public.social_relationships as rel
    left join public.actors as source on source.id = rel.source_actor_id
    left join public.actors as target on target.id = rel.target_actor_id
    where source.id is null
      or target.id is null
      or source.organization_id <> rel.organization_id
      or target.organization_id <> rel.organization_id
  ) as invalid_actor_refs,
  (
    select count(*)
    from (
      select
        organization_id,
        source_actor_id,
        target_actor_id,
        relationship_type,
        count(*) as copies
      from public.social_relationships
      group by 1, 2, 3, 4
      having count(*) > 1
    ) as duplicated
  ) as duplicate_edges;

-- 6. Existing organization, goal and initiative are unchanged.
-- Expected: one row — SwingX Rowing Club / Organize an introductory rowing day /
--           Introductory Rowing Day / planned
select
  organization.name as organization_name,
  goal.title as goal_title,
  initiative.title as initiative_title,
  initiative.status as initiative_status
from public.organizations as organization
join public.goals as goal
  on goal.organization_id = organization.id
join public.initiatives as initiative
  on initiative.goal_id = goal.id
where organization.id = 'a0000000-0000-4000-8000-000000000001';

-- 7. RLS remains enabled on organizational and graph tables.
-- Expected: 20 rows, all rls_enabled = true
select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled
from pg_class as c
join pg_namespace as n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
  and c.relname in (
    'organizations',
    'profiles',
    'organization_members',
    'people',
    'actors',
    'organizational_roles',
    'organizational_role_assignments',
    'groups',
    'group_memberships',
    'skills',
    'person_skills',
    'person_availability',
    'social_relationships',
    'agents',
    'goals',
    'initiatives',
    'tasks',
    'approvals',
    'agent_runs',
    'activities'
  )
order by c.relname;

-- 8. Demo questions the graph should be able to answer.

-- Who are the most connected people?
-- Expected: Daniel Okonkwo, Sophie Laurent, Amelia Hart, Ruth Keller near the top.
select
  person.display_name,
  count(*) as degree
from public.social_relationships as rel
join public.actors as actor
  on actor.id in (rel.source_actor_id, rel.target_actor_id)
join public.people as person on person.id = actor.person_id
where rel.organization_id = 'a0000000-0000-4000-8000-000000000001'
group by person.display_name
order by degree desc, person.display_name
limit 8;

-- Who has expertise in event organization?
select
  person.display_name,
  person_skill.proficiency
from public.person_skills as person_skill
join public.skills as skill on skill.id = person_skill.skill_id
join public.people as person on person.id = person_skill.person_id
where skill.slug = 'event-organization'
order by person_skill.proficiency desc nulls last, person.display_name;

-- Which members are available on Saturday?
select
  person.display_name,
  availability.start_time,
  availability.end_time,
  availability.notes
from public.person_availability as availability
join public.people as person on person.id = availability.person_id
where availability.weekday = 'saturday'
  and availability.is_available = true
order by person.display_name, availability.start_time;

-- Who connects coaching and the board?
select distinct person.display_name
from public.group_memberships as board
join public.group_memberships as coaching
  on coaching.person_id = board.person_id
join public.groups as board_group on board_group.id = board.group_id
join public.groups as coaching_group on coaching_group.id = coaching.group_id
join public.people as person on person.id = board.person_id
where board_group.slug = 'board-governance'
  and coaching_group.slug = 'coaching-team'
order by person.display_name;

-- Who could help organize an introductory rowing day?
select distinct person.display_name
from public.people as person
join public.person_skills as person_skill on person_skill.person_id = person.id
join public.skills as skill on skill.id = person_skill.skill_id
where skill.slug in ('event-organization', 'coaching', 'first-aid')
  and person.membership_status = 'active'
order by person.display_name;
