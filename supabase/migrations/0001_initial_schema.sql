-- KCA Phase 0 foundation. Run this migration in a Supabase project before enabling production auth.
create extension if not exists pgcrypto;

create type public.app_role as enum ('player', 'captain', 'admin');
create type public.player_status as enum ('draft', 'submitted', 'payment_pending', 'under_review', 'needs_changes', 'verified', 'rejected');
create type public.player_category as enum ('batter', 'bowler', 'all-rounder');
create type public.payment_status as enum ('created', 'pending', 'paid', 'failed', 'refunded', 'offline_pending');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.app_role not null default 'player',
  mobile text not null unique,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, mobile, display_name)
  values (new.id, coalesce(new.phone, ''), new.raw_user_meta_data ->> 'display_name')
  on conflict (id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

create sequence public.kca_id_seq start 1;
create table public.players (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  kca_id text unique,
  first_name text not null,
  last_name text not null,
  date_of_birth date not null,
  email text,
  shirt_size text check (shirt_size in ('S', 'M', 'L', 'XL', 'XXL')),
  category public.player_category not null,
  status public.player_status not null default 'draft',
  consent_at timestamptz,
  verified_at timestamptz,
  last_active_season_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.player_documents (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  storage_path text not null,
  document_type text not null,
  last_four text,
  uploaded_at timestamptz not null default now(),
  purged_at timestamptz
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  captain_player_id uuid not null references public.players(id),
  status text not null default 'pending' check (status in ('pending', 'active', 'suspended')),
  created_at timestamptz not null default now()
);

create table public.team_memberships (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  player_id uuid not null references public.players(id),
  status text not null default 'invited' check (status in ('invited', 'active', 'declined', 'transferred')),
  invited_at timestamptz not null default now(),
  accepted_at timestamptz,
  unique (team_id, player_id)
);

create table public.seasons (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  registration_opens_at timestamptz,
  registration_closes_at timestamptz,
  fee_paise integer not null default 0 check (fee_paise >= 0),
  status text not null default 'draft' check (status in ('draft', 'open', 'closed', 'archived')),
  created_at timestamptz not null default now()
);

create table public.season_entries (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.seasons(id) on delete cascade,
  player_id uuid not null references public.players(id),
  category public.player_category not null,
  shirt_size text,
  status text not null default 'submitted' check (status in ('submitted', 'under_review', 'eligible', 'rejected')),
  created_at timestamptz not null default now(),
  unique (season_id, player_id)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  purpose text not null check (purpose in ('player_registration', 'team_registration', 'season_entry')),
  reference_id uuid,
  amount_paise integer not null check (amount_paise > 0),
  status public.payment_status not null default 'created',
  provider text not null default 'razorpay',
  provider_order_id text unique,
  provider_payment_id text unique,
  offline_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  title text not null,
  body text not null,
  published_at timestamptz,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

create table public.audit_events (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.players enable row level security;
alter table public.player_documents enable row level security;
alter table public.teams enable row level security;
alter table public.team_memberships enable row level security;
alter table public.seasons enable row level security;
alter table public.season_entries enable row level security;
alter table public.payments enable row level security;
alter table public.announcements enable row level security;
alter table public.site_settings enable row level security;
alter table public.audit_events enable row level security;

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create policy "profile owner or admin" on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "profile owner updates own profile" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy "player owner or admin" on public.players for select using (user_id = auth.uid() or public.is_admin());
create policy "player owner creates own profile" on public.players for insert with check (user_id = auth.uid());
create policy "player owner edits before verification" on public.players for update using (user_id = auth.uid() and status in ('draft', 'needs_changes') or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
create policy "document owner or admin" on public.player_documents for select using (exists (select 1 from public.players p where p.id = player_id and (p.user_id = auth.uid() or public.is_admin())));
create policy "document owner uploads" on public.player_documents for insert with check (exists (select 1 from public.players p where p.id = player_id and p.user_id = auth.uid()));
create policy "public published announcements" on public.announcements for select using (published_at is not null and published_at <= now() or public.is_admin());
create policy "public open seasons" on public.seasons for select using (status = 'open' or public.is_admin());
create policy "admin manages content" on public.site_settings for all using (public.is_admin()) with check (public.is_admin());
create policy "admin reads audit events" on public.audit_events for select using (public.is_admin());

-- Storage bucket must remain private. Add storage.objects policies after creating the bucket:
-- insert into storage.buckets (id, name, public) values ('player-documents', 'player-documents', false);
create policy "player uploads own documents" on storage.objects for insert to authenticated
  with check (bucket_id = 'player-documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "player or admin reads documents" on storage.objects for select to authenticated
  using (bucket_id = 'player-documents' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
