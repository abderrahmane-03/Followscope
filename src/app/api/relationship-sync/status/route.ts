import {NextResponse} from 'next/server';
import {createServerSupabase} from '@/lib/supabase';
import {hasSupabase} from '@/lib/env';
import {isAuthorizedOwner} from '@/lib/owner';

const noStore = {'Cache-Control':'private, no-store, max-age=0'};
function fail(error:string,status:number) {
  return NextResponse.json({error},{status,headers:noStore});
}

/** Read-only capability report; this never triggers Instagram network requests. */
export async function GET() {
  if (!hasSupabase()) return fail('Supabase not configured',503);
  const db = await createServerSupabase();
  const {data:{user},error:authError} = await db.auth.getUser();
  if (authError || !user) return fail('Authentication required',401);
  if (!isAuthorizedOwner(user.email)) return fail('Unauthorized',403);

  const {data:snapshot,error:snapshotError} = await db.from('verified_relationship_snapshots')
    .select('provider_id,followers_total,following_total,captured_at')
    .eq('owner_id',user.id).eq('fully_validated',true)
    .order('captured_at',{ascending:false}).limit(1).maybeSingle();
  if (snapshotError) return fail('Migration 0003 required or database unavailable',503);

  const {data:sync,error:syncError} = await db.from('relationship_sync_status')
    .select('state,provider_id,last_error_code,last_attempt_at,last_complete_at')
    .eq('owner_id',user.id).maybeSingle();
  if (syncError) return fail('Migration 0003 required or database unavailable',503);

  return NextResponse.json({
    automaticSyncEnabled:false,
    reason:'No legally validated, authorized follower-list provider is installed.',
    lastState:sync?.state ?? 'disabled',
    lastErrorCode:sync?.last_error_code ?? null,
    lastAttemptAt:sync?.last_attempt_at ?? null,
    lastCompleteAt:sync?.last_complete_at ?? null,
    snapshot: snapshot ? {
      provider: snapshot.provider_id,
      followersTotal: snapshot.followers_total,
      followingTotal: snapshot.following_total,
      capturedAt: snapshot.captured_at
    } : null
  },{headers:noStore});
}
