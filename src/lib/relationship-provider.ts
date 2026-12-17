/**
 * A source-agnostic reader for complete Instagram relationship lists.
 *
 * This module makes NO requests to Instagram and ships with NO live provider.
 * Implementations must be independently reviewed for authorization, lawful data
 * access, retention and terms compliance before they may be connected.
 */
export type RelationshipSide = 'follower' | 'following';

export type ProviderPage = {
  /** Raw account usernames from a single provider page. */
  usernames: string[];
  /** Cursor for the NEXT page; must be null at the end of the dataset. */
  nextCursor: string | null;
  /** Must be true only for the final page. */
  isLastPage: boolean;
  /** Provider-declared FULL dataset size; verified against deduplicated rows. */
  expectedTotal: number;
};

export interface RelationshipProvider {
  readonly id: string;
  /** These attestations require human due diligence, not just a config switch. */
  readonly authorization: {
    ownerGrantedAccess: boolean;
    collectionPermitted: boolean;
    evidence: string;
  };
  fetchPage(side: RelationshipSide, cursor: string | null): Promise<unknown>;
}

export type VerifiedRelationshipSnapshot = {
  provider: string;
  evidence: string;
  followers: string[];
  following: string[];
  complete: true;
  capturedAt: string;
};

export type SyncErrorCode =
  | 'PROVIDER_NOT_AUTHORIZED'
  | 'PROVIDER_INVALID'
  | 'PAGE_MALFORMED'
  | 'PAGE_FETCH_FAILED'
  | 'PAGINATION_LOOP'
  | 'PAGE_LIMIT_REACHED'
  | 'USERNAME_INVALID'
  | 'DUPLICATE_USERNAME'
  | 'TOTAL_MISMATCH'
  | 'TOTAL_CHANGED'
  | 'TOO_MANY_ACCOUNTS';

export class RelationshipSyncError extends Error {
  readonly code: SyncErrorCode;
  constructor(code: SyncErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = 'RelationshipSyncError';
  }
}

const MAX_PAGES_PER_SIDE = 2500;
const MAX_ACCOUNTS_PER_SIDE = 100000;

function normalizeHandle(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new RelationshipSyncError('USERNAME_INVALID', 'The source returned a non-string username.');
  }
  const name = raw.trim().replace(/^@/, '').toLowerCase();
  if (!/^[a-z0-9._]{1,30}$/.test(name) || name.startsWith('.') || name.endsWith('.') || name.includes('..')) {
    throw new RelationshipSyncError('USERNAME_INVALID', 'The source returned an invalid username.');
  }
  return name;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Fail closed: no UI, count comparison or storage can treat partial pages as complete. */
export async function collectCompleteSide(provider: RelationshipProvider, side: RelationshipSide): Promise<string[]> {
  const usernames: string[] = [];
  const seenNames = new Set<string>();
  const seenCursors = new Set<string>();
  let cursor: string | null = null;
  let expectedTotal: number | null = null;

  for (let pageIndex = 0; pageIndex < MAX_PAGES_PER_SIDE; pageIndex += 1) {
    let candidate: unknown;
    try {
      candidate = await provider.fetchPage(side, cursor);
    } catch {
      // Do not leak provider response bodies, session information, or other user data.
      throw new RelationshipSyncError('PAGE_FETCH_FAILED', 'The source could not supply a complete page.');
    }

    if (!isRecord(candidate)
      || !Array.isArray(candidate.usernames)
      || typeof candidate.isLastPage !== 'boolean'
      || !Number.isSafeInteger(candidate.expectedTotal)
      || (candidate.expectedTotal as number) < 0
      || (candidate.expectedTotal as number) > MAX_ACCOUNTS_PER_SIDE
      || !(candidate.nextCursor === null || (typeof candidate.nextCursor === 'string'
        && candidate.nextCursor.length > 0 && candidate.nextCursor.length <= 2048))) {
      throw new RelationshipSyncError('PAGE_MALFORMED', 'The source page lacks required completion metadata.');
    }
    const page = candidate as ProviderPage;
    if (expectedTotal === null) expectedTotal = page.expectedTotal;
    if (page.expectedTotal !== expectedTotal) {
      throw new RelationshipSyncError('TOTAL_CHANGED', 'The source changed the expected total mid-sync.');
    }
    if (page.isLastPage !== (page.nextCursor === null)) {
      throw new RelationshipSyncError('PAGE_MALFORMED', 'Last-page status disagrees with the pagination cursor.');
    }
    // Reject too-large or duplicate batches before writing any data.
    if (page.usernames.length > MAX_ACCOUNTS_PER_SIDE - usernames.length) {
      throw new RelationshipSyncError('TOO_MANY_ACCOUNTS', 'The source exceeds the safe account limit.');
    }
    for (const rawName of page.usernames) {
      const name = normalizeHandle(rawName);
      if (seenNames.has(name)) {
        throw new RelationshipSyncError('DUPLICATE_USERNAME', 'Repeated username indicates an overlapping or inconsistent page.');
      }
      seenNames.add(name);
      usernames.push(name);
    }
    if (usernames.length > expectedTotal) {
      throw new RelationshipSyncError('TOTAL_MISMATCH', 'The source supplied more usernames than its declared total.');
    }
    if (page.isLastPage) {
      if (usernames.length !== expectedTotal) {
        throw new RelationshipSyncError('TOTAL_MISMATCH', 'The source did not return every username in its declared total.');
      }
      return usernames.sort();
    }
    const next = page.nextCursor as string;
    if (seenCursors.has(next)) {
      throw new RelationshipSyncError('PAGINATION_LOOP', 'The source repeated a pagination cursor.');
    }
    seenCursors.add(next);
    cursor = next;
  }
  throw new RelationshipSyncError('PAGE_LIMIT_REACHED', 'The source did not terminate pagination safely.');
}

export async function collectCompleteSnapshot(provider: RelationshipProvider): Promise<VerifiedRelationshipSnapshot> {
  if (!provider
    || !/^[a-z][a-z0-9_-]{1,63}$/.test(provider.id)
    || typeof provider.fetchPage !== 'function') {
    throw new RelationshipSyncError('PROVIDER_INVALID', 'An approved source adapter is required.');
  }
  const authorization = provider.authorization;
  if (!authorization?.ownerGrantedAccess || !authorization.collectionPermitted
    || typeof authorization.evidence !== 'string'
    || authorization.evidence.trim().length < 12
    || authorization.evidence.length > 2000) {
    throw new RelationshipSyncError('PROVIDER_NOT_AUTHORIZED', 'The source has not passed owner-authorization and data-use review.');
  }
  // Only yield a completed pair. If following fails after followers, neither is stored.
  const followers = await collectCompleteSide(provider, 'follower');
  const following = await collectCompleteSide(provider, 'following');
  return {
    provider: provider.id,
    evidence: authorization.evidence.trim(),
    followers,
    following,
    complete: true,
    capturedAt: new Date().toISOString()
  };
}
