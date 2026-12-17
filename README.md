# FollowScope v0.3 — relationship source readiness (Meta optional)

See [UPGRADE_v0.3.md](UPGRADE_v0.3.md) for deployment to the correct private repository, SQL migration 0003, tests, and verification.

**v0.3 implements a validated provider interface, atomic future snapshot storage, an authenticated sync-readiness page, and regression tests. No real Instagram relationship-list provider is enabled.** The app cannot detect real non-followers automatically until a permitted, complete data source is independently verified. Existing private login and manual review features remain intact.

---

# FollowScope v0.2 - no-Meta private review mode

**Start here on your iPhone:** [IPHONE_UPDATE_v0.2.md](./IPHONE_UPDATE_v0.2.md)

This release adds an owner-only Supabase email login, row-level-protected manual profile review queue, guided selection and review, and a new SQL migration. **No Meta Business Portfolio is necessary to use these features.** It does not retrieve Instagram follower username lists or automate unfollows. Every manual review entry is user-entered and is never labelled as a detected non-follower.

Apply SQL migration `supabase/migrations/0002_manual_review_queue.sql` before deploying and set `FOLLOWSCOPE_OWNER_EMAIL`, `APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in Vercel.

## Existing project documentation

# FollowScope — Instagram Creator Dashboard

**Status: runnable application scaffold + interactive standalone demo.**

FollowScope is a mobile-responsive, private dashboard for Instagram Creator accounts.
It separates **supported Meta account metrics** from **follower identity lists**, which
Meta's official API generally does not provide. The dashboard does not fabricate
real usernames or claim that an Instagram unfollow occurred.

## Delivered in v0.1

- Responsive Next.js dashboard, filters, non-followers/fans/mutuals screens.
- Fully interactive **fictional** demo at `/demo` (or `preview.html` without installing anything).
- Supabase email magic-link sign-in (server-side session cookies).
- Instagram API with Instagram Login OAuth authorization + state check + callback.
- AES-256-GCM encrypted Instagram access-token storage in a server-only table.
- Creator account username, follower and following **count** synchronization.
- Token refresh when nearing expiration and a daily count sync (Vercel Cron).
- Secure disconnect that deletes associated account data and encrypted token.
- Selection, CSV demo export, and a **guided** mass-unfollow review queue.
- Full-list comparison logic with pagination-completeness guard and tests.

### What is *not* implemented

- Automatic download of complete follower/following username lists: **not supported by the official Meta Instagram API**. Public Creator status does not change that.
- Automatic individual or mass unfollow: no official Meta endpoint; the provided controls open each profile on Instagram so you can unfollow manually.
- The live list-sync adapter is intentionally absent until a permitted, reliable provider exists. No scraping, password/cookie extraction or unverified source is bundled.
- A hosted website: deployment and live OAuth require **your** Meta/Supabase accounts and secrets.

## Quick preview (no configuration)

Open `preview.html` in any modern browser, including a computer or phone browser that supports opening local HTML files.
The preview is standalone and contains no real Instagram data.

To run the full Next.js project (Node.js 20.9+):

```sh
npm install
npm run dev
```

Open <http://localhost:3000/demo>. The root workspace remains disconnected until configured.

## Configure Supabase

1. Create a project at <https://supabase.com/dashboard>.
2. Open **SQL Editor** and run `supabase/migrations/0001_init.sql`.
3. In Supabase > Project settings > API keys, copy the **Project URL**, the **publishable key**, and the **service_role/secret key**. The last one MUST remain server-only.
4. In Authentication > URL Configuration, set **Site URL** to your deployed HTTPS address (for a local preview you may use `http://localhost:3000`). Include your callback URL `https://YOUR_DOMAIN/auth/callback` in allowed redirect URLs (and `http://localhost:3000/auth/callback` for local tests).
5. Enable email OTP/magic-link authentication and configure email delivery appropriately for production.
6. Copy `.env.example` to `.env.local` and populate the Supabase variables. Set `FOLLOWSCOPE_OWNER_EMAIL` to your own login email. Every Instagram API route checks this private-owner allowlist. For a private deployment, disable public signups in Supabase and invite only your own email. Do not commit the file.

## Configure Instagram OAuth

1. Create a Meta Developer app at <https://developers.facebook.com/apps/>.
2. Add **Instagram API with Instagram Login** / **Business Login for Instagram**, not the deprecated Basic Display API.
3. Configure Instagram login and register your exact redirect URI:

   `https://YOUR_HTTPS_DOMAIN/api/instagram/callback`

   Meta may require an HTTPS public development URL/tunnel; simply running on localhost may not work with registered OAuth redirects.
4. Use the **Instagram product's** client ID and client secret. Set `INSTAGRAM_APP_ID` and `INSTAGRAM_APP_SECRET` accordingly; these can differ from the overall Meta app credentials.
5. Request only `instagram_business_basic` for the provided integration. Ensure your Creator account is added as an app tester / has an appropriate app role while the Meta app is in development mode. Approvals and advanced access may be required for additional users.
6. Set `INSTAGRAM_REDIRECT_URI` to exactly the URI registered in your Meta app, including HTTPS, route, and trailing-slash behavior.
7. Generate an encryption key:

   ```sh
   openssl rand -base64 32
   ```

   Put the generated value in `APP_ENCRYPTION_KEY` (server-side only). Keep a backup of the key securely; losing it requires reconnecting Instagram. Never paste it into ChatGPT or a frontend file.
8. Set `APP_URL` to your deployed HTTPS origin.

## Authenticate and connect

1. Sign in at `/login` using your email (Supabase sends a magic link).
2. Visit the dashboard, then **Settings > Connect Instagram**.
3. Authorize your Creator account on Instagram's official login page.
4. The dashboard will show its current account follower/following *counts*. It will not show full identity lists.
5. Use **Sync metrics** to refresh counts. The daily cron can also refresh them.

## Daily cron synchronization

`vercel.json` schedules `GET /api/cron/sync` once a day at `03:00 UTC`.
Set a long random `CRON_SECRET` in your Vercel environment. Vercel Cron includes it in an Authorization bearer header. **Without** this variable, the endpoint returns 401. The cron updates account *counts only*; it does not retrieve relationship username lists.

For self-hosting, run a scheduled request with:

```sh
curl -H "Authorization: Bearer $CRON_SECRET" "https://YOUR_DOMAIN/api/cron/sync"
```

Never put the cron token in a browser URL or client code.

## Relationship data adapter — integration gate

`src/lib/compare.ts` provides:
- `compareRelationships({followers,following,complete})`
- `detectUnfollowers(previous,current)`

Both operations reject incomplete datasets. Full follower/following username access is not guaranteed by making your account public, using OAuth, or reading public profile counts. Before adding a new provider, evaluate its permission model, provenance, completeness/pagination, rate limits, privacy, permitted data uses, and reliability. Implement it separately and only display verified complete snapshots. The database schema includes future snapshot tables, but **no live relationship provider is enabled**.

## Guided mass-unfollow queue

Select users in the demo list, choose **Mass unfollow review**, and open each Instagram profile in turn. `Mark reviewed` indicates that you reviewed the account; it does **not** verify or execute an unfollow. This is intentionally not automated account-action software.

## Tests and project checks

```sh
npm run typecheck
npm run test
npm run build
```

The comparison logic also runs on Node.js 22 using `node --experimental-strip-types --test tests/compare.test.ts` without third-party packages. A production build requires `npm install` and live credentials for the OAuth flow. The OAuth flow itself must be validated against your Meta app and registered callback URL.

## Directory map

```text
src/app/                    Next.js App Router pages and API routes
src/components/dashboard.tsx Dashboard and guided queue UI
src/lib/instagram.ts        Meta OAuth and Graph calls (profile/counts)
src/lib/accounts.ts         Count sync and expiring-token refresh
src/lib/crypto.ts           AES-256-GCM credential encryption
src/lib/compare.ts          Verified follower/following set analysis
supabase/migrations/        RLS-enabled database schema
preview.html                Browser-openable standalone interactive demo
tests/                      Comparison correctness tests
```

## Reference documentation

- Meta developer docs: <https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/>
- Official Instagram API Postman collection: <https://www.postman.com/meta/instagram/collection/6yqw8pt/instagram-api>
- Supabase SSR authentication: <https://supabase.com/docs/guides/auth/server-side>

## Security checklist before going live

- HTTPS only for production, secure cookies, and exact Meta redirect URI.
- Keep `SUPABASE_SERVICE_ROLE_KEY`, `APP_ENCRYPTION_KEY`, `INSTAGRAM_APP_SECRET`, `CRON_SECRET` and the owner allowlist **server-only**.
- Never collect Instagram passwords, MFA codes, or browser session cookies.
- RLS policies protect account metadata/history; credential tables have no owner-readable policy.
- Account disconnect deletes related database rows via cascade (but cannot revoke Meta authorization itself; users may also revoke it within Instagram's App settings).
- Add rate limiting, audit logs, retention policy, error monitoring and a privacy policy before offering the product to others.

