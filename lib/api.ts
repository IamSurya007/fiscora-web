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
      const { clearSessionCookie } = await import('./session');
      clearSessionCookie();
      await auth.signOut();
      window.location.href = '/login';
    } catch {
      // ignore
    }
    return Promise.reject(error);
  }
);

export default api;
