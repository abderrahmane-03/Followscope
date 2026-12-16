-- FollowScope: owner-only public metadata and separately protected private credentials.
-- Execute in your Supabase SQL Editor. Never expose the service-role key to browsers.
create extension if not exists pgcrypto;

create table if not exists public.instagram_accounts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade unique,
  instagram_user_id text not null,
  username text not null,
  display_name text,
  avatar_url text,
  followers_count integer,
  following_count integer,
  last_count_sync timestamptz,
  status text not null default 'connected' check (status in ('connected','reauth_required','sync_error')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.instagram_accounts enable row level security;
create policy "Account owners can read their own metadata"
  on public.instagram_accounts for select to authenticated
  using ((select auth.uid()) = owner_id);

-- No owner-readable policy: credentials are server-only, even encrypted.
create table if not exists public.instagram_credentials (
  account_id uuid primary key references public.instagram_accounts(id) on delete cascade,
  token_encrypted text not null,
  issued_at timestamptz not null,
  expires_at timestamptz not null
);
alter table public.instagram_credentials enable row level security;

create table if not exists public.count_history (
  id bigint generated always as identity primary key,
  account_id uuid not null references public.instagram_accounts(id) on delete cascade,
  followers_count integer,
  following_count integer,
  recorded_at timestamptz not null default now()
);
create index if not exists count_history_account_time_idx on public.count_history(account_id,recorded_at desc);
alter table public.count_history enable row level security;
create policy "Owners can read count history"
  on public.count_history for select to authenticated
  using (exists(select 1 from public.instagram_accounts a where a.id=account_id and a.owner_id=(select auth.uid())));

-- Reserved for future verified and complete relationship-list sources.
-- No partial list may be promoted to complete.
create table if not exists public.relationship_snapshots (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.instagram_accounts(id) on delete cascade,
  provider text not null,
  complete boolean not null default false,
  followers_count integer not null default 0,
  following_count integer not null default 0,
  captured_at timestamptz not null default now()
);
alter table public.relationship_snapshots enable row level security;
create policy "Owners can read relationship snapshot status"
  on public.relationship_snapshots for select to authenticated
  using (exists(select 1 from public.instagram_accounts a where a.id=account_id and a.owner_id=(select auth.uid())));

create table if not exists public.relationship_members (
  snapshot_id uuid not null references public.relationship_snapshots(id) on delete cascade,
  side text not null check(side in ('follower','following')),
  username text not null,
  primary key(snapshot_id,side,username)
);
alter table public.relationship_members enable row level security;
create policy "Owners can read snapshot members"
  on public.relationship_members for select to authenticated
  using (exists(
    select 1 from public.relationship_snapshots s join public.instagram_accounts a on a.id=s.account_id
    where s.id=snapshot_id and s.complete=true and a.owner_id=(select auth.uid())
  ));

-- Queue is a review workflow, not an Instagram unfollow action.
create table if not exists public.unfollow_queue (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.instagram_accounts(id) on delete cascade,
  username text not null,
  review_status text not null default 'pending' check(review_status in ('pending','reviewed','skipped')),
  added_at timestamptz not null default now(),
  reviewed_at timestamptz,
  unique(account_id,username)
);
alter table public.unfollow_queue enable row level security;
create policy "Owners can manage manual review queue"
  on public.unfollow_queue for all to authenticated
  using (exists(select 1 from public.instagram_accounts a where a.id=account_id and a.owner_id=(select auth.uid())))
  with check (exists(select 1 from public.instagram_accounts a where a.id=account_id and a.owner_id=(select auth.uid())));
