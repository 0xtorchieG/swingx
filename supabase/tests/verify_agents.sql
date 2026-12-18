-- Ticket 05 verification for the Supabase SQL Editor.
-- Run AFTER seed.sql. Each query is independent.

-- 1. Three persistent agents in the demo organization.
-- Expected: 3
select count(*) as agent_count
from public.agents
where organization_id = 'a0000000-0000-4000-8000-000000000001';

-- 2. Three agent actors mapped 1:1 onto those agent records.
-- Expected: agents = 3, actors = 3, unmapped_agents = 0, human_people = 50, total_actors = 53
select
  (select count(*) from public.agents where organization_id = 'a0000000-0000-4000-8000-000000000001') as agents,
  (
    select count(*)
    from public.actors
    where organization_id = 'a0000000-0000-4000-8000-000000000001'
      and actor_type = 'agent'
  ) as agent_actors,
  (
    select count(*)
    from public.agents as agent
    where agent.organization_id = 'a0000000-0000-4000-8000-000000000001'
      and not exists (
        select 1
        from public.actors as actor
        where actor.agent_id = agent.id
      )
  ) as unmapped_agents,
  (
    select count(*)
    from public.actors
    where organization_id = 'a0000000-0000-4000-8000-000000000001'
      and actor_type = 'human'
  ) as human_actors,
  (
    select count(*)
    from public.actors
    where organization_id = 'a0000000-0000-4000-8000-000000000001'
  ) as total_actors;

-- 3. Agent configuration stores definition ids, not secrets.
-- Expected: 3 rows, secret_keys = 0
select
  agent.name,
  agent.agent_type,
  agent.configuration ->> 'definitionId' as definition_id,
  (
    select count(*)
    from jsonb_object_keys(agent.configuration) as key
    where key in ('api_key', 'apiKey', 'secret', 'token', 'password', 'xai_api_key')
  ) as secret_keys
from public.agents as agent
where agent.organization_id = 'a0000000-0000-4000-8000-000000000001'
order by agent.name;
