# FollowScope v0.3 — upgrade your existing live site

This update is for the **private GitHub repository** `abderrahmane-03/followscopeh` connected to `https://followscopeh.vercel.app`. Do not deploy to the separate public `Followscope` repository.

## What v0.3 delivers

- A *Sync readiness* page in the private dashboard, with read-only synchronization-status API.
- A source-neutral, permission-gated provider interface: `src/lib/relationship-provider.ts`.
- Strict pagination, deduplication, cursor, username and expected-total checks.
- A tested comparison pipeline that refuses to save either side if the other side fails.
- Server-only, atomic database RPC and Row Level Security for future complete-list snapshots.
- No automatic Instagram follower-list provider. There is NO login bypass, scraping, token harvesting or automatic unfollowing.

**Important:** Passing internal pagination checks proves consistency with a provider's reported totals; it does not prove that the provider actually has a complete, current list from Instagram. That also requires a source-rights and accuracy review.

## Apply SQL in Supabase first

1. Visit Supabase -> FollowScope -> SQL Editor -> New Query.
2. Open and paste `supabase/migrations/0003_verified_relationship_sync.sql`.
3. Run it **once**. It adds 3 tables and a service-role-only atomic storage function; it does not modify the manual review queue.
4. Check for success. Do not copy secret keys into GitHub or chat.

## Update the correct GitHub project

In the Codespace for **`/workspaces/followscopeh`** (not `/workspaces/Followscope`):

```bash
pwd
# Confirm /workspaces/followscopeh

git pull --ff-only origin main
```

Upload `FollowScope_v0.3_Update.zip` to the Codespace Explorer (drag and drop on desktop), then run:

```bash
unzip -o FollowScope_v0.3_Update.zip
npm install
npm run typecheck && npm test && npm run build
```

If all checks pass, review the source changes and push to the private repository:

```bash
git status --short
git add -A
git diff --cached --name-only
# Confirm there is NO .env.local, private key, or ZIP archive staged.
git commit -m "Release FollowScope v0.3"
git push origin main
```

Vercel should build from `abderrahmane-03/followscopeh` automatically. Check the latest commit on Vercel and ensure its status is `Ready`.

## Verify after deploying

1. Sign in at `https://followscopeh.vercel.app/login`.
2. Open the **Sync readiness** page from the sidebar.
3. Confirm it shows **Automatic username sync: Disabled** and **No verified follower-list snapshots yet**.
4. Test that the **Unfollow review queue** still works.
5. The private status endpoint `/api/relationship-sync/status` should return `401` if you sign out.

If the status page says "Migration 0003 required", double-check the SQL step. If Next.js compilation fails, **do not push**; share the terminal error rather than publishing a broken build.

## No additional environment variables needed

Your existing `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `FOLLOWSCOPE_OWNER_EMAIL`, and `APP_URL` remain in Vercel. No Meta app or business portfolio is required to deploy v0.3's offline-ready synchronization infrastructure.

## Future provider decision

The provider must be reviewed against `docs/PROVIDER_REVIEW_CHECKLIST.md` and supply complete, permissioned data before integrating it. The status UI deliberately has no active sync button yet. Do not set `automaticSyncEnabled` to true just to remove the warning.
