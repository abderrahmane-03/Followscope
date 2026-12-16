# FollowScope — iPhone-only setup

This archive puts the Next.js project directly at the ZIP root so it can be uploaded to GitHub Codespaces without moving folders.

1. On your iPhone, create a PRIVATE GitHub repository called `followscope` and enable **Add a README** to create the initial branch.
2. On GitHub, open the repository. Tap **Code > Codespaces > Create codespace on main**. In Safari, use **Request Desktop Website** if controls are hidden.
3. In the Codespaces editor, in the left Explorer, upload this ZIP to the repository root using the folder context menu **Upload...**. If mobile Safari does not show this upload control, use the iOS Git client Working Copy to import the ZIP and push to GitHub instead.
4. From the Codespaces terminal run:

   unzip -o FollowScope_iPhone_Ready.zip
   rm FollowScope_iPhone_Ready.zip
   npm install
   npm run typecheck
   npm run test
   npm run dev

5. Open the forwarded port 3000 from the Codespaces **Ports** tab, then append `/demo` to its URL. It displays fictional data only.
6. In the Codespaces terminal, when ready, run:

   git add .
   git commit -m "Add FollowScope starter"
   git push

7. In Safari go to https://vercel.com/new, sign in with GitHub, import the `followscope` repository and configure environment variables before launching the private live app.
8. Create a Supabase project (https://supabase.com/dashboard) and run `supabase/migrations/0001_init.sql`; configure the environment variables in `.env.example` via your hosting provider. Secrets must not be stored in the repository.
9. Create the Instagram API login app at https://developers.facebook.com/apps/ and set its OAuth redirect URL to your deployed site callback.

Important: Meta API does not generally give complete followers/following username lists. This starter synchronizes account follower COUNTS after setup; no live non-follower names, and no automatic mass unfollow are implemented. See README.md for details.
