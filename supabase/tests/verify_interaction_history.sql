-- Ticket 10 data checks for the Supabase SQL Editor.
-- Run after seed.sql. These queries do not execute the TypeScript services.

-- 1. At least 30 seeded interaction events, all marked demo history.
-- Expected: activities >= 45, seeded = activities, simulated_reviews = 2, tasks = 0
select
  (select count(*) from public.activities
    where organization_id = 'a0000000-0000-4000-8000-000000000001') as activities,
  (select count(*) from public.activities
    where organization_id = 'a0000000-0000-4000-8000-000000000001'
      and metadata @> '{"seeded": true}'::jsonb) as seeded,
  (select count(*) from public.activities
    where organization_id = 'a0000000-0000-4000-8000-000000000001'
      and metadata @> '{"simulated": true}'::jsonb) as simulated_reviews,
  (select count(*) from public.tasks
    where organization_id = 'a0000000-0000-4000-8000-000000000001') as tasks;

-- 2. Human-to-agent, agent-to-human and agent-to-agent events all exist.
-- Expected: each count > 0
select
  count(*) filter (
    where actor_type = 'human' and metadata->>'targetActorType' = 'agent'
  ) as human_to_agent,
  count(*) filter (
    where actor_type = 'agent' and metadata->>'targetActorType' = 'human'
  ) as agent_to_human,
  count(*) filter (
    where actor_type = 'agent' and metadata->>'targetActorType' = 'agent'
  ) as agent_to_agent
from public.activities
where organization_id = 'a0000000-0000-4000-8000-000000000001';

-- 3. Every source actor resolves to a demo person or a demo agent.
-- Expected: unresolved_actors = 0
select count(*) as unresolved_actors
from public.activities as activity
where activity.organization_id = 'a0000000-0000-4000-8000-000000000001'
  and activity.actor_id is not null
  and not exists (
    select 1
    from public.people as person
    where person.id = activity.actor_id
      and person.is_demo = true
  )
  and not exists (
    select 1
    from public.agents as agent
    where agent.id = activity.actor_id
      and agent.organization_id = activity.organization_id
  );

-- 4. Target actors, when present, also resolve.
-- Expected: unresolved_targets = 0
select count(*) as unresolved_targets
from public.activities as activity
where activity.organization_id = 'a0000000-0000-4000-8000-000000000001'
  and activity.metadata->>'targetActorId' is not null
  and not exists (
    select 1
    from public.people as person
    where person.id = (activity.metadata->>'targetActorId')::uuid
  )
  and not exists (
    select 1
    from public.agents as agent
    where agent.id = (activity.metadata->>'targetActorId')::uuid
      and agent.organization_id = activity.organization_id
  );

-- 5. Initiative and collaboration references resolve.
-- Expected: dangling_initiatives = 0, dangling_collaborations = 0
select
  (
    select count(*)
    from public.activities as activity
    where activity.organization_id = 'a0000000-0000-4000-8000-000000000001'
      and (
        (activity.entity_type = 'initiative' and activity.entity_id is not null)
        or activity.metadata ? 'initiativeId'
      )
      and not exists (
        select 1
        from public.initiatives as initiative
        where initiative.id = coalesce(
          case when activity.entity_type = 'initiative' then activity.entity_id end,
          (activity.metadata->>'initiativeId')::uuid
        )
        and initiative.organization_id = activity.organization_id
      )
  ) as dangling_initiatives,
  (
    select count(*)
    from public.activities as activity
    where activity.organization_id = 'a0000000-0000-4000-8000-000000000001'
      and (
        (activity.entity_type = 'collaboration' and activity.entity_id is not null)
        or activity.metadata ? 'collaborationId'
      )
      and not exists (
        select 1
        from public.collaborations as collaboration
        where collaboration.id = coalesce(
          case when activity.entity_type = 'collaboration' then activity.entity_id end,
          (activity.metadata->>'collaborationId')::uuid
        )
        and collaboration.organization_id = activity.organization_id
      )
  ) as dangling_collaborations;

-- 6. Demo collaboration is completed, work items stay proposed, relationships unchanged.
-- Expected: collaborations = 1, proposed_work_items = 4, non_proposed = 0,
--           agent_runs = 4, active_relationships = 127, profiles = 0
select
  (select count(*) from public.collaborations
    where organization_id = 'a0000000-0000-4000-8000-000000000001') as collaborations,
  (select count(*) from public.collaboration_work_items
    where organization_id = 'a0000000-0000-4000-8000-000000000001'
      and status = 'proposed') as proposed_work_items,
  (select count(*) from public.collaboration_work_items
    where organization_id = 'a0000000-0000-4000-8000-000000000001'
      and status <> 'proposed') as non_proposed_work_items,
  (select count(*) from public.agent_runs
    where organization_id = 'a0000000-0000-4000-8000-000000000001') as agent_runs,
  (select count(*) from public.social_relationships
    where organization_id = 'a0000000-0000-4000-8000-000000000001'
      and status = 'active') as active_relationships,
  (select count(*) from public.profiles) as profiles;

-- 7. Query by actor, type and initiative is possible from the seeded rows.
-- Expected: helena_events > 0, proposed_responsibilities = 4, initiative_events >= 30
select
  (
    select count(*)
    from public.activities
    where organization_id = 'a0000000-0000-4000-8000-000000000001'
      and (
        actor_id = 'c0000000-0000-4000-8000-000000000001'
        or metadata->>'targetActorId' = 'c0000000-0000-4000-8000-000000000001'
      )
  ) as helena_events,
  (
    select count(*)
    from public.activities
    where organization_id = 'a0000000-0000-4000-8000-000000000001'
      and activity_type = 'responsibility.proposed'
  ) as proposed_responsibilities,
  (
    select count(*)
    from public.activities
    where organization_id = 'a0000000-0000-4000-8000-000000000001'
      and (
        (entity_type = 'initiative' and entity_id = 'a0000000-0000-4000-8000-000000000003')
        or metadata->>'initiativeId' = 'a0000000-0000-4000-8000-000000000003'
      )
  ) as initiative_events;
