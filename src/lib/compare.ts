/** Compare only FULL, verified datasets; never represent partial lists as complete. */
export type RelationshipLists = { followers: string[]; following: string[]; complete: boolean };
export type Comparison = { notFollowingBack: string[]; fans: string[]; mutuals: string[] };

export function normalizeUsername(username: string): string {
  return username.trim().replace(/^@/, '').toLowerCase();
}
export function compareRelationships(input: RelationshipLists): Comparison {
  if (!input.complete) throw new Error('Cannot compare incomplete Instagram relationship lists');
  const followers = new Set(input.followers.map(normalizeUsername).filter(Boolean));
  const following = new Set(input.following.map(normalizeUsername).filter(Boolean));
  return {
    notFollowingBack: [...following].filter(name => !followers.has(name)).sort(),
    fans: [...followers].filter(name => !following.has(name)).sort(),
    mutuals: [...following].filter(name => followers.has(name)).sort()
  };
}
export function detectUnfollowers(previous: RelationshipLists, current: RelationshipLists): string[] {
  if (!previous.complete || !current.complete) throw new Error('Two complete snapshots required');
  const currentFollowers = new Set(current.followers.map(normalizeUsername));
  return [...new Set(previous.followers.map(normalizeUsername))]
    .filter(name => name && !currentFollowers.has(name)).sort();
}
