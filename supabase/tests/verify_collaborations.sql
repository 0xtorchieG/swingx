-- Ticket 06 structural checks. Run in the SQL Editor after applying
-- 20261218153000_agent_collaborations.sql.

select 'collaborations_table' as check,
  (select count(*) from information_schema.tables
    where table_schema = 'public' and table_name = 'collaborations') as value;

select 'collaboration_child_tables' as check,
  (select count(*) from information_schema.tables
    where table_schema = 'public'
      and table_name in (
        'collaboration_steps',
        'collaboration_artifacts',
        'collaboration_work_items'
      )) as value;

select 'collaboration_rls' as check,
  (select count(*) from pg_class as cls
    join pg_namespace as ns on ns.oid = cls.relnamespace
    where ns.nspname = 'public'
      and cls.relname in (
        'collaborations',
        'collaboration_steps',
        'collaboration_artifacts',
        'collaboration_work_items'
      )
      and cls.relrowsecurity) as value;

select 'collaboration_select_only' as check,
  (
    select count(*)
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'collaborations',
        'collaboration_steps',
        'collaboration_artifacts',
        'collaboration_work_items'
      )
      and cmd = 'SELECT'
  ) as select_policies,
  (
    select count(*)
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'collaborations',
        'collaboration_steps',
        'collaboration_artifacts',
        'collaboration_work_items'
      )
      and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')
  ) as write_policies;

select 'seeded_demo_collaboration' as check,
  (select count(*) from public.collaborations
    where id = 'f3000000-0000-4000-8000-000000000001'
      and status = 'completed') as value;

select 'work_items_are_proposed' as check,
  (select count(*) from public.collaboration_work_items where status <> 'proposed') as value;
