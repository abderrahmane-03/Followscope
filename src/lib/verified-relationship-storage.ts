/** Server-only persistence of already validated, complete relationship snapshots. */
import {createAdminSupabase} from './supabase';
import type {VerifiedRelationshipSnapshot} from './relationship-provider';

/** Server-only atomic database RPC, never callable from the browser. */
export async function saveVerifiedSnapshotForOwner(
  ownerId: string,
  snapshot: VerifiedRelationshipSnapshot
): Promise<string> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(ownerId)) {
    throw new Error('Invalid authenticated owner identifier.');
  }
  if (!snapshot.complete) throw new Error('Incomplete snapshots cannot be stored.');
  const db = createAdminSupabase();
  const {data,error} = await db.rpc('store_verified_relationship_snapshot', {
    p_owner_id: ownerId,
    p_provider_id: snapshot.provider,
    p_evidence: snapshot.evidence,
    p_followers: snapshot.followers,
    p_following: snapshot.following
  });
  if (error || typeof data !== 'string') {
    throw new Error('Unable to store verified relationship snapshot. Check migration 0003.');
  }
  return data;
}
