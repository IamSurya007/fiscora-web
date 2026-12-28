import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { apiBaseUrl } from './env';

const api = axios.create({
  baseURL: apiBaseUrl(),
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor: attach fresh Firebase ID token before every request.
// We dynamically require auth so Firebase is never initialized during SSR/build.
api.interceptors.request.use(
  async (config) => {
    try {
      // Dynamic import ensures this never runs on the server
      if (typeof window !== 'undefined') {
        const { auth } = await import('./firebase');
        const user = auth.currentUser;
        if (user) {
          // The SDK refreshes the token itself when it is near expiry. Forcing a
          // network refresh on every request caused random sign-outs on flaky networks.
          const token = await user.getIdToken();
          config.headers['Authorization'] = `Bearer ${token}`;
        }
      }
    } catch (error) {
      // If token fetch fails, proceed without auth header (will 401 on server)
      console.error('[API] Failed to get ID token:', error);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

type RetriableConfig = InternalAxiosRequestConfig & { _authRetried?: boolean };

// Response interceptor: on a 401, force-refresh the ID token and retry once.
// Only sign out when the retry is also rejected (or no token can be obtained),
// so a single stale token or a transient backend hiccup doesn't log the user out.
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetriableConfig | undefined;
    if (error.response?.status !== 401 || typeof window === 'undefined' || !original) {
      return Promise.reject(error);
    }

    const { auth } = await import('./firebase');

    if (!original._authRetried) {
      original._authRetried = true;
      const user = auth.currentUser;
      if (user) {
        try {
          const token = await user.getIdToken(true);
          original.headers.set('Authorization', `Bearer ${token}`);
          return api.request(original);
        } catch (refreshError) {
          // Being offline says nothing about the session, so keep them signed in.
          if ((refreshError as { code?: string }).code === 'auth/network-request-failed') return Promise.reject(error);
          console.error('[API] Token refresh after 401 failed:', refreshError);
        }
      }
    }

    try {
      const { clearSessionCookie, loginPath, setSignedOutReason } = await import('./session');
      setSignedOutReason('expired');
      const target = loginPath();
      clearSessionCookie();
      await auth.signOut();
      window.location.href = target;
    } catch {
      // ignore
    }
    return Promise.reject(error);
  }
);

type ApiFailure = { code?: string; response?: { status?: number; data?: { message?: unknown } } };

/** True when the request never reached the server, or no reply came back. */
export const isNetworkError = (err: unknown) => {
  const e = err as ApiFailure & { isAxiosError?: boolean };
  return !e?.response && (e?.code === 'ERR_NETWORK' || e?.code === 'ECONNABORTED' || e?.code === 'ETIMEDOUT');
};

export const isNotFound = (err: unknown) => (err as ApiFailure)?.response?.status === 404;

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * What to tell the user after a failed request: the server's own words for a
 * mistake they can fix, plain text for everything else. Never raw error text.
 */
export function apiMessage(err: unknown, fallback: string): string {
  const e = err as ApiFailure;
  if (isNetworkError(err)) {
    return typeof navigator !== 'undefined' && !navigator.onLine
      ? "You're offline. Nothing was saved. Your changes are still here."
      : `${fallback} Check your connection and try again.`;
  }
  const status = e?.response?.status;
  if (status === 429) return 'Too many requests. Try again in a minute.';
  if (status && status >= 400 && status < 500 && status !== 401) {
    const message = e.response?.data?.message;
    const list = (Array.isArray(message) ? message : [message]).filter((m): m is string => typeof m === 'string' && !!m);
    if (list.length) return list.map(sentence).join('. ');
  }
  return fallback;
}

export default api;
