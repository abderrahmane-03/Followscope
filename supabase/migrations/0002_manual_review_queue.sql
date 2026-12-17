-- FollowScope 0.2: private, manual review queue without any Meta dependency.
-- Apply ONCE using Supabase > SQL Editor after 0001_init.sql.
-- These entries are not automatically detected Instagram non-followers.
create table if not exists public.manual_review_queue (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  username text not null,
  review_status text not null default 'pending'
    check (review_status in ('pending','reviewed','skipped')),
  added_at timestamptz not null default now(),
  reviewed_at timestamptz,
  constraint review_username_length check (char_length(username) between 1 and 30),
  constraint review_owner_username_unique unique (owner_id,username)
);
create index if not exists manual_review_owner_status_idx
  on public.manual_review_queue(owner_id,review_status,added_at desc);
alter table public.manual_review_queue enable row level security;
-- Restrict all CRUD to a signed-in owner's own rows.
create policy "Review owner SELECT" on public.manual_review_queue
  for select to authenticated using ((select auth.uid())=owner_id);
create policy "Review owner INSERT" on public.manual_review_queue
  for insert to authenticated with check ((select auth.uid())=owner_id);
create policy "Review owner UPDATE" on public.manual_review_queue
  for update to authenticated using ((select auth.uid())=owner_id)
  with check ((select auth.uid())=owner_id);
create policy "Review owner DELETE" on public.manual_review_queue
  for delete to authenticated using ((select auth.uid())=owner_id);
