const FALLBACK = '/dashboard';
const BASE = 'http://fiscora.invalid';

/**
 * Turn a `?redirect=` value into a safe in-app path. Only same-origin
 * relative paths ("/expenses?month=2026-11") are allowed; anything that could
 * leave the site ("//evil.com", "/\\evil.com", "https://…", "javascript:…")
 * falls back to the dashboard.
 */
export function safeRedirectPath(value: string | null | undefined, fallback = FALLBACK): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return fallback;
  }
  // Reject control characters (tabs and newlines are stripped by URL parsers).
  if (/[\u0000-\u001f\u007f]/.test(value)) return fallback;
  try {
    const url = new URL(value, BASE);
    if (url.origin !== BASE) return fallback;
    if (url.pathname === '/login' || url.pathname.startsWith('/login/')) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
