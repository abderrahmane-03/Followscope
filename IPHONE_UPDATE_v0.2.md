# FollowScope v0.2 - iPhone-only update (no Meta required)

This version runs with your existing Vercel deployment and Supabase project.
It does NOT retrieve Instagram followers/following or automatically unfollow anyone.

## 1. Supabase: apply the new SQL migration FIRST

In Supabase > FollowScope > SQL Editor, paste and run:

`supabase/migrations/0002_manual_review_queue.sql`

This adds the `manual_review_queue` table. Leave your original six tables unchanged.

## 2. Vercel: configure project environment variables

FollowScope project > Settings > Environment Variables > Production:

- `NEXT_PUBLIC_SUPABASE_URL` = your existing Supabase project URL (already set)
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = existing public key (already set)
- `FOLLOWSCOPE_OWNER_EMAIL` = YOUR own sign-in email (set this before deploying)
- `APP_URL` = `https://followscopeh.vercel.app`

No Meta app, Business Portfolio, `INSTAGRAM_APP_ID`, token encryption secret, or Supabase service-role key is needed for the private manual queue.
Do NOT enter Instagram passwords or server secrets into ChatGPT.

## 3. Supabase authentication URL configuration

Authentication > URL Configuration:

Site URL: `https://followscopeh.vercel.app`

Redirect URL: `https://followscopeh.vercel.app/auth/callback`

Enable email provider and magic links in Authentication. The owner's email is the only one allowed to receive a sign-in link from the FollowScope login form. The authorization gate also checks the server's configured email.

## 4. Update project from your iPhone (GitHub Codespaces)

- Save `FollowScope_v0.2_iPhone_Update.zip` in the iPhone Files app.
- Upload the ZIP to the ROOT of your GitHub `Followscope` repository (Safari > GitHub > Add file > Upload files > Commit changes).
- Return to Codespaces, open a terminal in `/workspaces/Followscope`, and run:

```bash
git pull --ff-only
unzip -o FollowScope_v0.2_iPhone_Update.zip
npm run typecheck
npm run build
```

If typecheck/build succeeds, commit and push the updated source:

```bash
git add -A
git commit -m "FollowScope v0.2 private login and manual review"
git push origin main
```

Vercel's GitHub integration should deploy a new production build. Verify its deployment status in Vercel. After saving new Vercel environment variables, redeploy if necessary.

## 5. Test from your iPhone

1. Visit `https://followscopeh.vercel.app/login`.
2. Use the email configured in `FOLLOWSCOPE_OWNER_EMAIL` and request your sign-in link.
3. Open the link from your mailbox using Safari.
4. In the private dashboard, use `Unfollow review queue` in the sidebar.
5. Add a known username, select it, and start a guided manual review.
6. The `Open Instagram profile` link opens Instagram. Unfollow manually on Instagram; marking `reviewed` is not verification.

## Known limitations

- Actual non-follower detection is unavailable without a reliable, permitted complete-list data source.
- There is NO automatic Instagram login or bulk unfollow here.
- The code has been source-checked here, but we were unable to run a full dependency-based production build in this environment. Do NOT publish until `npm run typecheck` and `npm run build` pass in Codespaces.
- Existing Supabase e-mail rate limits may apply. Use a configured sender for production use if Supabase default e-mail becomes insufficient.
