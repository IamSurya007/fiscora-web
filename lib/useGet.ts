'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import api from './api';

export interface Query<T> {
  data?: T;
  /** Set when there is nothing to show because the request failed. */
  error?: unknown;
  /** First load: nothing to show yet. */
  loading: boolean;
  /** Loading again; `data` is the previous content and should be dimmed. */
  refreshing: boolean;
  /** When `data` was loaded, if a later refresh of it failed. */
  staleSince?: number;
  reload: () => void;
  setData: (update: (data: T) => T) => void;
}

type Params = Record<string, string | number | boolean | undefined | null>;

interface State<T> {
  data?: T;
  dataKey?: string;
  at?: number;
  settled?: string;
  error?: unknown;
}

const keyOf = (url: string, params?: Params) => {
  const entries = Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== null && v !== '');
  const query = new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString();
  return query ? `${url}?${query}` : url;
};

/**
 * Loads one address of the API. A reply for an address that is no longer
 * wanted (the month changed meanwhile) is dropped, so an old month can never
 * overwrite the new one. Pass null to load nothing.
 */
export function useGet<T>(url: string | null, params?: Params): Query<T> {
  const key = url === null ? null : keyOf(url, params);
  const [state, setState] = useState<State<T>>({});
  const [attempt, setAttempt] = useState(0);
  const request = key === null ? undefined : `${key}#${attempt}`;

  useEffect(() => {
    if (key === null) return;
    const controller = new AbortController();
    api
      .get<T>(key, { signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) setState({ data: res.data, dataKey: key, at: Date.now(), settled: request });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setState((s) => ({ ...s, error, settled: request }));
      });
    return () => controller.abort();
  }, [key, request]);

  const pending = request !== undefined && state.settled !== request;
  // After a failure, only content that belongs to this address may stay.
  const own = state.dataKey === key;
  const failed = !pending && state.error !== undefined && request !== undefined;
  const data = pending || own ? state.data : undefined;

  return {
    data: key === null ? undefined : data,
    error: failed && data === undefined ? state.error : undefined,
    loading: pending && data === undefined,
    refreshing: pending && data !== undefined,
    staleSince: failed && data !== undefined ? state.at : undefined,
    reload: useCallback(() => setAttempt((n) => n + 1), []),
    setData: useCallback(
      (update: (data: T) => T) => setState((s) => (s.data === undefined ? s : { ...s, data: update(s.data) })),
      [],
    ),
  };
}

function subscribeOnline(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

export const useOnline = () =>
  useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);

/** Follows a CSS media query, e.g. to pick rows or a table. */
export function useMedia(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}

export const useIsPhone = () => useMedia('(max-width: 767.98px)');
