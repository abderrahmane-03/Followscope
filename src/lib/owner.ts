/** An additional application-level private-owner gate; enable only one email. */
export function isAuthorizedOwner(email: string | undefined | null): boolean {
  const allowed=process.env.FOLLOWSCOPE_OWNER_EMAIL?.trim().toLowerCase();
  return Boolean(allowed && email && email.trim().toLowerCase() === allowed);
}
