/**
 * The `fiscora-session` cookie is only a hint for proxy.ts (which cannot see
 * Firebase auth state) so it can route signed-in and signed-out visitors.
 * Only AuthContext and the sign-in layout set it, and only for a signed-in
 * Firebase user; anything may clear it.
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

/** Why the login page is being shown; cleared by the page load that follows. */
let reason: 'expired' | 'signed-out' | null = null;

export function setSignedOutReason(next: 'expired' | 'signed-out') {
  // An expired session signs the user out as well; keep the first reason.
  reason ??= next;
}

export function clearSignedOutReason() {
  reason = null;
}

/** The login page, set to return to where the user was unless they chose to leave. */
export function loginPath(location: { pathname: string; search: string } = window.location): string {
  if (reason === 'signed-out' || location.pathname.startsWith('/login')) return '/login';
  const params = new URLSearchParams({ redirect: location.pathname + location.search });
  if (reason === 'expired') params.set('reason', 'expired');
  return `/login?${params}`;
}
