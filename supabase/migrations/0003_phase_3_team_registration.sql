-- KCA Phase 3: One-time team registration, captain-managed rosters, and invitations.
-- Apply this after 0001_initial_schema.sql and 0002_phase_2_player_registry.sql.

create type public.team_status as enum ('under_review', 'active', 'suspended', 'disbanded');
create type public.team_membership_status as enum ('invited', 'active', 'declined');

-- Update existing teams table with additional fields
alter table public.teams add column if not exists city text;
alter table public.teams add column if not exists contact_person text;
alter table public.teams add column if not exists logo_path text;
alter table public.teams drop column if exists status cascade;
alter table public.teams add column status public.team_status not null default 'under_review';

-- Create team configuration settings
insert into public.site_settings (key, value) values 
  ('team_registration_fee_paise', '100000'::jsonb),
  ('team_invitation_expiry_days', '7'::jsonb)
on conflict (key) do update set value = excluded.value;

-- Drop old team policies and recreate with strict controls
drop policy if exists "public read teams" on public.teams;
drop policy if exists "captain creates team" on public.teams;

create policy "team owner or admin reads team" on public.teams
  for select using (
    captain_player_id = (select id from public.players where user_id = auth.uid()) or public.is_admin()
  );

create policy "verified player creates team" on public.teams
  for insert with check (
    exists (select 1 from public.players where user_id = auth.uid() and status = 'verified') and
    captain_player_id = (select id from public.players where user_id = auth.uid())
  );

create policy "captain or admin updates team" on public.teams
  for update using (
    captain_player_id = (select id from public.players where user_id = auth.uid()) or public.is_admin()
  ) with check (
    captain_player_id = (select id from public.players where user_id = auth.uid()) or public.is_admin()
  );

-- Team membership policies: strict, no direct browser mutations
drop policy if exists "team members read" on public.team_memberships;
drop policy if exists "captain invites members" on public.team_memberships;

create policy "team member or admin reads membership" on public.team_memberships
  for select using (
    player_id = (select id from public.players where user_id = auth.uid()) or
    exists (select 1 from public.teams t where t.id = team_id and t.captain_player_id = (select id from public.players where user_id = auth.uid())) or
    public.is_admin()
  );

create policy "no direct membership mutations from browser" on public.team_memberships
  for all using (false) with check (false);

-- Storage policy for team logos
create policy "team logo upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'team-logos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "team logo read" on storage.objects for select to authenticated
  using (bucket_id = 'team-logos');

-- Indexes for performance
create index if not exists teams_captain_idx on public.teams(captain_player_id);
create index if not exists teams_status_idx on public.teams(status);
create index if not exists team_memberships_team_id_idx on public.team_memberships(team_id);
create index if not exists team_memberships_player_id_idx on public.team_memberships(player_id);
create index if not exists team_memberships_expires_at_idx on public.team_memberships(expires_at);

-- Audit for team operations
create policy "admin reads audit events" on public.audit_events
  for select using (public.is_admin());
