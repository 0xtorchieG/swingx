begin;

select plan(18);

select has_table('public', 'agent_runs', 'agent_runs is the execution history table');
select hasnt_table('public', 'agent_executions', 'agent_executions was renamed');
select has_type('public', 'agent_run_status', 'run status enum uses the run name');
select hasnt_type('public', 'agent_execution_status', 'old execution status enum was renamed');

select policies_are(
  'public',
  'agent_runs',
  array['agent_runs_select_member'],
  'authenticated users may only select agent_runs'
);

select policies_are(
  'public',
  'approvals',
  array[
    'approvals_select_member',
    'approvals_insert_pending_member',
    'approvals_update_admin'
  ],
  'approvals: members insert pending rows, admins decide'
);

insert into public.organizations (id, name)
values
  ('b0000000-0000-4000-8000-000000000001', 'Org Alpha'),
  ('b0000000-0000-4000-8000-000000000002', 'Org Beta');

insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  created_at,
  updated_at,
  raw_app_meta_data,
  raw_user_meta_data
)
values
  (
    '00000000-0000-0000-0000-000000000000',
    'b0000000-0000-4000-8000-000000000011',
    'authenticated',
    'authenticated',
    'alpha-owner@example.com',
    extensions.crypt('test-password', extensions.gen_salt('bf')),
    now(),
    now(),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Alpha Owner"}'::jsonb
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    'b0000000-0000-4000-8000-000000000012',
    'authenticated',
    'authenticated',
    'alpha-member@example.com',
    extensions.crypt('test-password', extensions.gen_salt('bf')),
    now(),
    now(),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Alpha Member"}'::jsonb
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    'b0000000-0000-4000-8000-000000000021',
    'authenticated',
    'authenticated',
    'beta-owner@example.com',
    extensions.crypt('test-password', extensions.gen_salt('bf')),
    now(),
    now(),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Beta Owner"}'::jsonb
  );

insert into public.organization_members (
  organization_id,
  profile_id,
  role,
  membership_status
)
values
  (
    'b0000000-0000-4000-8000-000000000001',
    'b0000000-0000-4000-8000-000000000011',
    'owner',
    'active'
  ),
  (
    'b0000000-0000-4000-8000-000000000001',
    'b0000000-0000-4000-8000-000000000012',
    'member',
    'active'
  ),
  (
    'b0000000-0000-4000-8000-000000000002',
    'b0000000-0000-4000-8000-000000000021',
    'owner',
    'active'
  );

insert into public.goals (id, organization_id, title)
values
  (
    'b0000000-0000-4000-8000-000000000031',
    'b0000000-0000-4000-8000-000000000001',
    'Alpha goal'
  ),
  (
    'b0000000-0000-4000-8000-000000000032',
    'b0000000-0000-4000-8000-000000000002',
    'Beta goal'
  );

insert into public.agents (
  id,
  organization_id,
  name,
  agent_type
)
values (
  'b0000000-0000-4000-8000-000000000041',
  'b0000000-0000-4000-8000-000000000001',
  'Coordinator',
  'coordinator'
);

insert into public.approvals (
  id,
  organization_id,
  agent_id,
  requested_by_type,
  requested_by_id,
  action_type,
  status
)
values (
  'b0000000-0000-4000-8000-000000000051',
  'b0000000-0000-4000-8000-000000000001',
  'b0000000-0000-4000-8000-000000000041',
  'agent',
  'b0000000-0000-4000-8000-000000000041',
  'send_external_communication',
  'pending'
);

select throws_ok(
  $$
    update public.goals
    set organization_id = 'b0000000-0000-4000-8000-000000000002'
    where id = 'b0000000-0000-4000-8000-000000000031'
  $$,
  'P0001',
  'organization_id cannot be changed',
  'rows cannot be moved across organizations'
);

select throws_ok(
  $$
    delete from public.organization_members
    where organization_id = 'b0000000-0000-4000-8000-000000000002'
      and profile_id = 'b0000000-0000-4000-8000-000000000021'
  $$,
  'P0001',
  'cannot remove the last organization owner',
  'the last owner cannot be deleted'
);

select throws_ok(
  $$
    update public.organization_members
    set role = 'member'
    where organization_id = 'b0000000-0000-4000-8000-000000000002'
      and profile_id = 'b0000000-0000-4000-8000-000000000021'
  $$,
  'P0001',
  'cannot demote or deactivate the last organization owner',
  'the last owner cannot be demoted'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"b0000000-0000-4000-8000-000000000011","role":"authenticated"}',
  true
);
set local role authenticated;

select is(
  (select count(*)::integer from public.organizations),
  1,
  'alpha owner cannot select another organization'
);

select is(
  (select name from public.organizations),
  'Org Alpha',
  'alpha owner sees only Org Alpha'
);

select is(
  (select count(*)::integer from public.goals),
  1,
  'alpha owner cannot select another organization goal'
);

select throws_ok(
  $$
    insert into public.agent_runs (
      organization_id,
      agent_id,
      status
    )
    values (
      'b0000000-0000-4000-8000-000000000001',
      'b0000000-0000-4000-8000-000000000041',
      'queued'
    )
  $$,
  '42501',
  'authenticated cannot insert agent_runs'
);

select lives_ok(
  $$
    insert into public.approvals (
      organization_id,
      action_type,
      requested_by_type,
      requested_by_id,
      status
    )
    values (
      'b0000000-0000-4000-8000-000000000001',
      'delete_important_data',
      'human',
      'b0000000-0000-4000-8000-000000000011',
      'pending'
    )
  $$,
  'admin can insert a pending approval'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"b0000000-0000-4000-8000-000000000012","role":"authenticated"}',
  true
);
set local role authenticated;

select throws_ok(
  $$
    update public.approvals
    set status = 'approved'
    where id = 'b0000000-0000-4000-8000-000000000051'
  $$,
  '42501',
  'ordinary members cannot decide approvals'
);

select throws_ok(
  $$
    insert into public.approvals (
      organization_id,
      action_type,
      requested_by_type,
      requested_by_id,
      status
    )
    values (
      'b0000000-0000-4000-8000-000000000001',
      'send_external_communication',
      'human',
      'b0000000-0000-4000-8000-000000000012',
      'approved'
    )
  $$,
  '42501',
  'members cannot insert a pre-approved approval'
);

select throws_ok(
  $$
    insert into public.agents (
      organization_id,
      name,
      agent_type
    )
    values (
      'b0000000-0000-4000-8000-000000000001',
      'Unauthorized Agent',
      'custom'
    )
  $$,
  '42501',
  'ordinary members cannot create agents'
);

select throws_ok(
  $$
    insert into public.organization_members (
      organization_id,
      profile_id,
      role,
      membership_status
    )
    values (
      'b0000000-0000-4000-8000-000000000001',
      'b0000000-0000-4000-8000-000000000021',
      'member',
      'active'
    )
  $$,
  '42501',
  'ordinary members cannot add memberships'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"b0000000-0000-4000-8000-000000000021","role":"authenticated"}',
  true
);
set local role authenticated;

select is(
  (select count(*)::integer from public.goals),
  1,
  'beta owner cannot read alpha goals'
);

select isnt(
  (select title from public.goals),
  'Alpha goal',
  'beta owner does not see the alpha goal title'
);

select * from finish();

rollback;
