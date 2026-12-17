/** A manual review item is not evidence of an Instagram follow relationship. */
export type ReviewStatus = 'pending' | 'reviewed' | 'skipped';
export type ReviewItem = {
  id: string;
  username: string;
  review_status: ReviewStatus;
  added_at: string;
  reviewed_at: string | null;
};

export function normalizeReviewUsername(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.trim().replace(/^@/, '').toLowerCase();
  if (!/^[a-z0-9._]{1,30}$/.test(name)) return null;
  if (name.startsWith('.') || name.endsWith('.') || name.includes('..')) return null;
  return name;
}

export function isReviewStatus(value: unknown): value is ReviewStatus {
  return value === 'pending' || value === 'reviewed' || value === 'skipped';
}
