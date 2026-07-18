-- KCA Phase 2: server-controlled player transitions, payment webhooks and private-document retention.
-- Apply this after 0001_initial_schema.sql.

alter table public.payments add column if not exists provider_event_id text unique;
alter table public.players add column if not exists rejection_reason text;
alter table public.players add column if not exists review_note text;

-- Browser clients may read their own application but all mutations occur through
-- authenticated server routes. This prevents a player from self-verifying or
-- altering payment/review state through the Supabase browser client.
drop policy if exists "player owner creates own profile" on public.players;
drop policy if exists "player owner edits before verification" on public.players;
drop policy if exists "document owner uploads" on public.player_documents;

create policy "player may not directly mutate player records" on public.players
  for all using (false) with check (false);

create policy "player may not directly mutate document metadata" on public.player_documents
  for all using (false) with check (false);

create policy "payment owner or admin" on public.payments for select
  using (user_id = auth.uid() or public.is_admin());

-- The bucket is private. Files are uploaded only under the authenticated user's
-- UUID folder; document metadata is recorded by a server route after validation.
create policy "player deletes own unlinked upload" on storage.objects for delete to authenticated
  using (bucket_id = 'player-documents' and (storage.foldername(name))[1] = auth.uid()::text);

-- Only a partial identifier can be retained for manual review. Full Aadhaar
-- numbers must never be written into a database field.
alter table public.player_documents add constraint player_documents_last_four_format
  check (last_four is null or last_four ~ '^[0-9]{4}$');

create index if not exists payments_reference_id_idx on public.payments(reference_id);
create index if not exists player_documents_player_id_idx on public.player_documents(player_id);
create index if not exists audit_events_created_at_idx on public.audit_events(created_at desc);

-- This is intentionally callable only by the service role used by the
-- authenticated admin review route. Row locking makes KCA ID assignment safe
-- if two administrators attempt the same review simultaneously.
create or replace function public.issue_kca_id(target_player_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare existing_id text;
declare new_id text;
begin
  select kca_id into existing_id from public.players where id = target_player_id for update;
  if not found then raise exception 'Player not found'; end if;
  if existing_id is not null then return existing_id; end if;
  new_id := 'KCA-' || lpad(nextval('public.kca_id_seq')::text, 6, '0');
  update public.players set kca_id = new_id, status = 'verified', verified_at = now(), rejection_reason = null where id = target_player_id;
  return new_id;
end;
$$;
revoke all on function public.issue_kca_id(uuid) from public;
