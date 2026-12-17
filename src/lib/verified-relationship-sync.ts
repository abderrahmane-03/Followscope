/**
 * Entry point for a FUTURE approved provider; never invoked by a live route
 * until provider authorization and complete-list provenance are established.
 */
import {compareRelationships, type Comparison} from './compare.ts';
import {collectCompleteSnapshot, type RelationshipProvider, type VerifiedRelationshipSnapshot} from './relationship-provider.ts';

export type SyncResult = { snapshotId: string; comparison: Comparison; capturedAt: string };

/** Inject storage during testing so failed validation cannot leave a partial snapshot. */
export async function runApprovedRelationshipSync(
  provider: RelationshipProvider,
  saveCompleted: (snapshot: VerifiedRelationshipSnapshot) => Promise<string>
): Promise<SyncResult> {
  const snapshot = await collectCompleteSnapshot(provider);
  const comparison = compareRelationships(snapshot);
  const snapshotId = await saveCompleted(snapshot);
  return {snapshotId,comparison,capturedAt:snapshot.capturedAt};
}
