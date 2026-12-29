'use client';

import { useCallback, useRef, useState } from 'react';
import api, { apiMessage, isNetworkError } from './api';

export const SAVE_FAILED = "Couldn't save. Your changes are still here. Try again.";

/**
 * Runs one save at a time. A second click or Enter while the first is still on
 * its way does nothing, and a failure is kept as text to show in the form.
 */
export function useSave() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = useCallback(async (action: () => Promise<void>, fallback = SAVE_FAILED) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(isNetworkError(err) && navigator.onLine ? fallback : apiMessage(err, fallback));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);

  return { busy, error, setError, save };
}

/** crypto.randomUUID needs a secure page; plain http on a home network is not. */
export function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Creates a record that can be sent again safely. If the reply to a save is
 * lost, saving again sends the same id and the server returns the first record
 * instead of adding a second one. [amend] is called when the form was changed
 * between the two tries, because the server may have kept the first version.
 */
export function useCreateOnce() {
  const attempt = useRef<{ id: string; body?: string }>(null);

  return useCallback(async function create<T extends { id: string }>(
    url: string,
    payload: object,
    amend: (saved: T) => Promise<unknown>,
    idField = 'clientId',
  ): Promise<T> {
    attempt.current ??= { id: newId() };
    const body = JSON.stringify([url, payload]);
    const changed = attempt.current.body !== undefined && attempt.current.body !== body;
    attempt.current.body ??= body;
    const { data } = await api.post<T>(url, { ...payload, [idField]: attempt.current.id });
    if (changed) await amend(data);
    attempt.current = null;
    return data;
  }, []);
}

/**
 * The same for records that cannot be edited: when the form was changed after
 * a lost reply, the version the server may have kept is deleted and the new
 * one is saved under its own id, which later tries send again.
 */
export function useCreateOrReplace() {
  const attempt = useRef<{ id: string; body: string; maybeSaved: boolean }>(null);

  return useCallback(async function create<T extends { id: string }>(url: string, payload: object): Promise<T> {
    const body = JSON.stringify([url, payload]);
    const last = attempt.current;
    if (last?.maybeSaved && last.body !== body) {
      // Returns the record if it was saved. If not, it is saved and deleted here.
      const { data } = await api.post<T>(url, { ...payload, clientId: last.id });
      await api.delete(`${url}/${data.id}`);
      attempt.current = null;
    }
    const now = (attempt.current ??= { id: newId(), body, maybeSaved: false });
    now.body = body;
    try {
      const { data } = await api.post<T>(url, { ...payload, clientId: now.id });
      attempt.current = null;
      return data;
    } catch (err) {
      // Refused by the server (4xx) means not saved; anything else may be.
      const status = (err as { response?: { status?: number } }).response?.status;
      if (!status || status >= 500) now.maybeSaved = true;
      throw err;
    }
  }, []);
}
