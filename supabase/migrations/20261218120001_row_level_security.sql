-- Row Level Security for the organizational data model.
-- Ordinary user operations use the authenticated role and never bypass RLS.
-- The service role key remains server-only and bypasses RLS by design.

-- ---------------------------------------------------------------------------
-- Membership helpers
-- SECURITY DEFINER avoids recursive RLS checks against organization_members.
-- ---------------------------------------------------------------------------

create or replace function public.is_organization_member(organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organization_members as membership
    where membership.organization_id = is_organization_member.organization_id
      and membership.profile_id = auth.uid()
      and membership.membership_status = 'active'
  );
$$;

create or replace function public.is_organization_admin(organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organization_members as membership
    where membership.organization_id = is_organization_admin.organization_id
      and membership.profile_id = auth.uid()
      and membership.membership_status = 'active'
      and membership.role in ('owner', 'admin')
  );
$$;

revoke all on function public.is_organization_member(uuid) from public;
revoke all on function public.is_organization_admin(uuid) from public;
grant execute on function public.is_organization_member(uuid) to authenticated;
grant execute on function public.is_organization_admin(uuid) to authenticated;

revoke all on function public.set_updated_at() from public;
revoke all on function public.enforce_organization_consistency() from public;
revoke all on function public.handle_new_user() from public;
revoke all on function public.handle_new_organization() from public;

-- ---------------------------------------------------------------------------
-- Grants
-- anon has no table access. authenticated is still constrained by RLS.
-- ---------------------------------------------------------------------------

revoke all on table public.organizations from anon, authenticated;
revoke all on table public.profiles from anon, authenticated;
revoke all on table public.organization_members from anon, authenticated;
revoke all on table public.agents from anon, authenticated;
revoke all on table public.goals from anon, authenticated;
revoke all on table public.initiatives from anon, authenticated;
revoke all on table public.tasks from anon, authenticated;
revoke all on table public.approvals from anon, authenticated;
revoke all on table public.agent_executions from anon, authenticated;
revoke all on table public.activities from anon, authenticated;

grant select, insert, update, delete on table public.organizations to authenticated;
grant select, insert, update, delete on table public.profiles to authenticated;
grant select, insert, update, delete on table public.organization_members to authenticated;
grant select, insert, update, delete on table public.agents to authenticated;
grant select, insert, update, delete on table public.goals to authenticated;
grant select, insert, update, delete on table public.initiatives to authenticated;
grant select, insert, update, delete on table public.tasks to authenticated;
grant select, insert, update, delete on table public.approvals to authenticated;
grant select, insert, update, delete on table public.agent_executions to authenticated;
grant select, insert, update, delete on table public.activities to authenticated;

-- ---------------------------------------------------------------------------
-- Enable RLS
-- ---------------------------------------------------------------------------

alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.organization_members enable row level security;
alter table public.agents enable row level security;
alter table public.goals enable row level security;
alter table public.initiatives enable row level security;
alter table public.tasks enable row level security;
alter table public.approvals enable row level security;
alter table public.agent_executions enable row level security;
alter table public.activities enable row level security;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------

create policy profiles_select_self_or_comember
  on public.profiles
  for select
  to authenticated
  using (
    id = auth.uid()
    or exists (
      select 1
      from public.organization_members as subject_membership
      where subject_membership.profile_id = profiles.id
        and public.is_organization_member(subject_membership.organization_id)
    )
  );

create policy profiles_insert_self
  on public.profiles
  for insert
  to authenticated
  with check (id = auth.uid());

create policy profiles_update_self
  on public.profiles
  for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- ---------------------------------------------------------------------------
-- organizations
-- ---------------------------------------------------------------------------

create policy organizations_select_member
  on public.organizations
  for select
  to authenticated
  using (public.is_organization_member(id));

create policy organizations_insert_authenticated
  on public.organizations
  for insert
  to authenticated
  with check (auth.uid() is not null);

create policy organizations_update_admin
  on public.organizations
  for update
  to authenticated
  using (public.is_organization_admin(id))
  with check (public.is_organization_admin(id));

create policy organizations_delete_owner
  on public.organizations
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.organization_members as membership
      where membership.organization_id = organizations.id
        and membership.profile_id = auth.uid()
        and membership.membership_status = 'active'
        and membership.role = 'owner'
    )
  );

-- ---------------------------------------------------------------------------
-- organization_members
-- ---------------------------------------------------------------------------

create policy organization_members_select_self_or_member
  on public.organization_members
  for select
  to authenticated
  using (
    profile_id = auth.uid()
    or public.is_organization_member(organization_id)
  );

create policy organization_members_insert_admin
  on public.organization_members
  for insert
  to authenticated
  with check (public.is_organization_admin(organization_id));

create policy organization_members_update_admin
  on public.organization_members
  for update
  to authenticated
  using (public.is_organization_admin(organization_id))
  with check (public.is_organization_admin(organization_id));

create policy organization_members_delete_admin
  on public.organization_members
  for delete
  to authenticated
  using (public.is_organization_admin(organization_id));

-- ---------------------------------------------------------------------------
-- Shared organization-scoped policies
-- Members may read and write operational records in their organization.
-- Creating agents is limited to owners and admins.
-- ---------------------------------------------------------------------------

create policy agents_select_member
  on public.agents
  for select
  to authenticated
  using (public.is_organization_member(organization_id));

create policy agents_insert_admin
  on public.agents
  for insert
  to authenticated
  with check (public.is_organization_admin(organization_id));

create policy agents_update_admin
  on public.agents
  for update
  to authenticated
  using (public.is_organization_admin(organization_id))
  with check (public.is_organization_admin(organization_id));

create policy agents_delete_admin
  on public.agents
  for delete
  to authenticated
  using (public.is_organization_admin(organization_id));

create policy goals_select_member
  on public.goals
  for select
  to authenticated
  using (public.is_organization_member(organization_id));

create policy goals_insert_member
  on public.goals
  for insert
  to authenticated
  with check (public.is_organization_member(organization_id));

create policy goals_update_member
  on public.goals
  for update
  to authenticated
  using (public.is_organization_member(organization_id))
  with check (public.is_organization_member(organization_id));

create policy goals_delete_admin
  on public.goals
  for delete
  to authenticated
  using (public.is_organization_admin(organization_id));

create policy initiatives_select_member
  on public.initiatives
  for select
  to authenticated
  using (public.is_organization_member(organization_id));

create policy initiatives_insert_member
  on public.initiatives
  for insert
  to authenticated
  with check (public.is_organization_member(organization_id));

create policy initiatives_update_member
  on public.initiatives
  for update
  to authenticated
  using (public.is_organization_member(organization_id))
  with check (public.is_organization_member(organization_id));

create policy initiatives_delete_admin
  on public.initiatives
  for delete
  to authenticated
  using (public.is_organization_admin(organization_id));

create policy tasks_select_member
  on public.tasks
  for select
  to authenticated
  using (public.is_organization_member(organization_id));

create policy tasks_insert_member
  on public.tasks
  for insert
  to authenticated
  with check (public.is_organization_member(organization_id));

create policy tasks_update_member
  on public.tasks
  for update
  to authenticated
  using (public.is_organization_member(organization_id))
  with check (public.is_organization_member(organization_id));

create policy tasks_delete_member
  on public.tasks
  for delete
  to authenticated
  using (public.is_organization_member(organization_id));

create policy approvals_select_member
  on public.approvals
  for select
  to authenticated
  using (public.is_organization_member(organization_id));

create policy approvals_insert_member
  on public.approvals
  for insert
  to authenticated
  with check (public.is_organization_member(organization_id));

create policy approvals_update_member
  on public.approvals
  for update
  to authenticated
  using (public.is_organization_member(organization_id))
  with check (public.is_organization_member(organization_id));

create policy agent_executions_select_member
  on public.agent_executions
  for select
  to authenticated
  using (public.is_organization_member(organization_id));

create policy agent_executions_insert_member
  on public.agent_executions
  for insert
  to authenticated
  with check (public.is_organization_member(organization_id));

create policy agent_executions_update_member
  on public.agent_executions
  for update
  to authenticated
  using (public.is_organization_member(organization_id))
  with check (public.is_organization_member(organization_id));

create policy activities_select_member
  on public.activities
  for select
  to authenticated
  using (public.is_organization_member(organization_id));

create policy activities_insert_member
  on public.activities
  for insert
  to authenticated
  with check (public.is_organization_member(organization_id));
