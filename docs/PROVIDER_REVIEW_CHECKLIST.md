# FollowScope v0.3 — relationship-list source approval

**Default decision: no eligible provider. Automatic relationship syncing remains disabled.**

For an independent provider to be integrated, verify ALL of the following before writing an adapter. Do not treat a vendor marketing claim as permission or completeness evidence.

1. **Authorization and provenance:** the provider documents the right to supply both user-level lists to the account owner, with appropriate permissions and platform-terms compliance. Avoid unauthorized collection, private endpoints, session cookies, password forwarding, CAPTCHA circumvention or undocumented scraping.
2. **Data accuracy:** verify on a controlled Instagram account with a known complete following and follower list. Test private and deleted/deactivated accounts in those lists. Understand how source totals are derived and whether Instagram restricts visibility.
3. **Pagination:** require an explicit terminal page, stable provider-declared totals, unique cursors and unique normalized usernames. `collectCompleteSnapshot()` rejects nonterminal or inconsistent feeds.
4. **Coverage:** test accounts with hundreds, thousands and (where relevant) tens of thousands of follows; document any cap. If the provider cannot prove full coverage, leave it disabled.
5. **Security:** authenticate using provider-controlled, revocable authorization, not Instagram passwords or session cookies; keep all provider tokens server-side. Record only minimum necessary data, use HTTPS and restricted vendor scopes.
6. **Privacy:** establish retention and deletion policies for usernames and snapshots, provide disconnect/delete controls, avoid sharing lists with unrelated parties, and respect applicable law.
7. **Reliability:** define retries, backoffs, error monitoring and rate limits consistent with the provider's rules. If pages fail, never replace the last complete snapshot or mark the current run successful.
8. **Operational review:** approve provider access in a code review; persist both sets atomically using `store_verified_relationship_snapshot`. No active provider is shipped in v0.3.

## Integration points

- `src/lib/relationship-provider.ts`: `RelationshipProvider` interface and `collectCompleteSnapshot()`.
- `src/lib/verified-relationship-sync.ts`: validates and compares both sides before invoking storage.
- `src/lib/verified-relationship-storage.ts`: server-only Supabase RPC persistence.
- `supabase/migrations/0003_verified_relationship_sync.sql`: protected tables + atomic RPC.
- `src/app/api/relationship-sync/status/route.ts`: authenticated read-only status endpoint.

*These protections check internal consistency; they cannot independently establish whether Instagram supplied every real account, nor do they authorize the data acquisition itself.*

## Primary official references

- Meta official Instagram API: https://www.postman.com/meta/instagram/collection/6yqw8pt/instagram-api
- Meta IGUser fields, including count metrics: https://developers.facebook.com/docs/graph-api/reference/shadow-ig-user
- Instagram Terms of Use: https://srt.facebook.com/help/instagram/581066165581870/
