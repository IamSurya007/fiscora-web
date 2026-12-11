/**
 * The `fiscora-session` cookie is only a hint for proxy.ts (which cannot see
 * Firebase auth state) so it can route signed-in and signed-out visitors.
 * AuthContext is the only place that sets it; anything may clear it.
 */
export const SESSION_COOKIE = 'fiscora-session';
const LEGACY_SESSION_COOKIE = 'spendly-session';
const MAX_AGE_SECONDS = 60 * 60;

function expire(name: string) {
  document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax`;
}

export function setSessionCookie() {
  document.cookie = `${SESSION_COOKIE}=1; path=/; max-age=${MAX_AGE_SECONDS}; SameSite=Lax`;
  // Users from the Spendly days may still carry the old cookie; proxy.ts no
  // longer reads it, so drop it once they are signed in again.
  expire(LEGACY_SESSION_COOKIE);
}

export function clearSessionCookie() {
  expire(SESSION_COOKIE);
  expire(LEGACY_SESSION_COOKIE);
}
