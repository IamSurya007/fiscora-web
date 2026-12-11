'use client';

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { formatINR as formatINRBase, HIDE_AMOUNTS_KEY } from '@/lib/formatters';

/**
 * "Hide amounts" privacy mode (for screen sharing or using the app in public).
 * A per-browser preference stored in localStorage; toggling it re-renders every
 * component that formats money through useFormatINR(), no page reload needed.
 */
interface HideAmountsValue {
  hidden: boolean;
  setHidden: (hidden: boolean) => void;
  toggle: () => void;
}

const HideAmountsContext = createContext<HideAmountsValue>({
  hidden: false,
  setHidden: () => {},
  toggle: () => {},
});

const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return window.localStorage.getItem(HIDE_AMOUNTS_KEY) === '1';
  } catch {
    return false;
  }
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  // Keep other tabs in step too.
  const onStorage = (e: StorageEvent) => {
    if (e.key === HIDE_AMOUNTS_KEY) onChange();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener('storage', onStorage);
  };
}

function write(hidden: boolean) {
  try {
    window.localStorage.setItem(HIDE_AMOUNTS_KEY, hidden ? '1' : '0');
  } catch {
    // Storage unavailable (private mode); nothing to persist.
  }
  listeners.forEach((l) => l());
}

export function HideAmountsProvider({ children }: { children: ReactNode }) {
  // The server snapshot is `false`, so the first client render matches the
  // server HTML; React then re-renders with the stored preference.
  const hidden = useSyncExternalStore(subscribe, read, () => false);
  const setHidden = useCallback((next: boolean) => write(next), []);
  const toggle = useCallback(() => write(!read()), []);
  const value = useMemo(() => ({ hidden, setHidden, toggle }), [hidden, setHidden, toggle]);
  return <HideAmountsContext.Provider value={value}>{children}</HideAmountsContext.Provider>;
}

export function useHideAmounts() {
  return useContext(HideAmountsContext);
}

/** formatINR that respects (and re-renders on) the "hide amounts" setting. */
export function useFormatINR(): (amount: number) => string {
  const { hidden } = useHideAmounts();
  return useCallback((amount: number) => formatINRBase(amount, { hidden }), [hidden]);
}

