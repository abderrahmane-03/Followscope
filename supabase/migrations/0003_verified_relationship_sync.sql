-- FollowScope v0.3 — schema for verified, complete relationship snapshots.
-- Apply once after 0001 and 0002 in the Supabase SQL Editor.
-- This does NOT enable access to Instagram's follower lists.
-- All writes require a backend service-role RPC. Authenticated users get read-only RLS.

create table if not exists public.verified_relationship_snapshots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  provider_id text not null,
  evidence text not null,
  followers_total integer not null check (followers_total between 0 and 100000),
  following_total integer not null check (following_total between 0 and 100000),
  fully_validated boolean not null default true check (fully_validated = true),
  captured_at timestamptz not null default now()
);
create index if not exists verified_snapshots_owner_time_idx
  on public.verified_relationship_snapshots(owner_id, captured_at desc);
alter table public.verified_relationship_snapshots enable row level security;

create policy "Owners read their complete snapshots"
  on public.verified_relationship_snapshots
  for select to authenticated using ((select auth.uid()) = owner_id);

create table if not exists public.verified_relationship_members (
  snapshot_id uuid not null references public.verified_relationship_snapshots(id) on delete cascade,
  side text not null check (side in ('follower', 'following')),
  username text not null check (
    char_length(username) between 1 and 30
    and username = lower(username)
    and username ~ '^[a-z0-9._]+$'
    and username not like '.%'
    and username not like '%.'
    and username not like '%..%'
  ),
  primary key (snapshot_id, side, username)
);
create index if not exists verified_members_side_idx
  on public.verified_relationship_members(snapshot_id, side);
alter table public.verified_relationship_members enable row level security;

create policy "Owners read verified snapshot usernames"
  on public.verified_relationship_members
  for select to authenticated using (
    exists (
      select 1 from public.verified_relationship_snapshots s
      where s.id = snapshot_id
        and s.fully_validated = true
        and s.owner_id = (select auth.uid())
    )
  );

-- Progress metadata; no public/authenticated write policies.
create table if not exists public.relationship_sync_status (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  provider_id text,
  state text not null default 'disabled'
    check (state in ('disabled','pending','complete','failed')),
  last_error_code text,
  last_attempt_at timestamptz,
  last_complete_at timestamptz
);
alter table public.relationship_sync_status enable row level security;
create policy "Owners read their sync status"
  on public.relationship_sync_status
  for select to authenticated using ((select auth.uid()) = owner_id);

-- One transaction stores both validated sides or nothing.
-- IMPORTANT: only call from an audited, authorized backend after pagination checks.
create or replace function public.store_verified_relationship_snapshot(
  p_owner_id uuid,
  p_provider_id text,
  p_evidence text,
  p_followers text[],
  p_following text[]
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_id uuid;
  v_follower_count integer;
  v_following_count integer;
begin
  if p_owner_id is null or p_provider_id !~ '^[a-z][a-z0-9_-]{1,63}$'
     or p_evidence is null or length(btrim(p_evidence)) < 12
     or length(p_evidence) > 2000
     or p_followers is null or p_following is null then
    raise exception 'Invalid verified-snapshot inputs';
  end if;

  v_follower_count := cardinality(p_followers);
  v_following_count := cardinality(p_following);
  if v_follower_count > 100000 or v_following_count > 100000 then
    raise exception 'Account count exceeds configured limit';
  end if;

  if exists (
    select 1 from unnest(p_followers || p_following) as t(username)
    where username is null or length(username) not between 1 and 30
      or username !~ '^[a-z0-9._]+$'
      or username like '.%' or username like '%.' or username like '%..%'
  ) then
    raise exception 'Invalid username in verified snapshot';
  end if;

  if (select count(distinct username) from unnest(p_followers) as t(username)) <> v_follower_count
     or (select count(distinct username) from unnest(p_following) as t(username)) <> v_following_count then
    raise exception 'Duplicate username in verified snapshot';
  end if;

  insert into public.verified_relationship_snapshots
    (owner_id, provider_id, evidence, followers_total, following_total, fully_validated)
  values (p_owner_id, p_provider_id, btrim(p_evidence), v_follower_count, v_following_count, true)
  returning id into v_id;

  insert into public.verified_relationship_members (snapshot_id, side, username)
    select v_id, 'follower', username from unnest(p_followers) as t(username);
  insert into public.verified_relationship_members (snapshot_id, side, username)
    select v_id, 'following', username from unnest(p_following) as t(username);

  insert into public.relationship_sync_status
    (owner_id, provider_id, state, last_error_code, last_attempt_at, last_complete_at)
  values (p_owner_id, p_provider_id, 'complete', null, now(), now())
  on conflict (owner_id) do update set
    provider_id = excluded.provider_id,
    state = excluded.state,
    last_error_code = null,
    last_attempt_at = excluded.last_attempt_at,
    last_complete_at = excluded.last_complete_at;

  return v_id;
end;
$$;

-- Supabase service-role is the ONLY role allowed to execute the write RPC.
revoke all on function public.store_verified_relationship_snapshot(uuid,text,text,text[],text[]) from public, anon, authenticated;
grant execute on function public.store_verified_relationship_snapshot(uuid,text,text,text[],text[]) to service_role;
