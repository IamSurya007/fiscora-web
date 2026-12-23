import { EMPTY_BOOK, parseBook, serialise, type Book } from './book';

/**
 * The book lives in this browser's localStorage and nowhere else.
 * Damaged data is never overwritten: it is moved aside first, and only when the user asks.
 */
export const STORAGE_KEY = 'siteMoneyBook';
const DAMAGED_PREFIX = `${STORAGE_KEY}.damaged.`;

export type StoreState =
  | { status: 'loading' }
  | { status: 'ready'; book: Book }
  | { status: 'damaged'; raw: string; reason: string }
  | { status: 'blocked' };

export type SaveResult = { ok: true } | { ok: false; message: string };

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

const NOT_SAVED = 'Not saved. This browser refused to store it: its storage may be full or turned off.';
const DAMAGED = 'Not saved. The saved data can no longer be read.';

export function createStore(getStorage: () => Storage) {
  let state: StoreState = { status: 'loading' };
  const listeners = new Set<() => void>();

  const set = (next: StoreState) => {
    state = next;
    listeners.forEach((l) => l());
  };

  /** What storage holds now. It may have been changed by another tab. */
  function read(): StoreState {
    let raw: string | null;
    try {
      raw = getStorage().getItem(STORAGE_KEY);
    } catch {
      return { status: 'blocked' };
    }
    // Emptied while the page was open: keep what is on screen rather than lose it.
    if (raw === null) return state.status === 'ready' ? state : { status: 'ready', book: EMPTY_BOOK };
    const parsed = parseBook(raw);
    return parsed.ok ? { status: 'ready', book: parsed.book } : { status: 'damaged', raw, reason: parsed.reason };
  }

  function write(book: Book): SaveResult {
    try {
      getStorage().setItem(STORAGE_KEY, serialise(book));
    } catch {
      return { ok: false, message: NOT_SAVED };
    }
    set({ status: 'ready', book });
    return { ok: true };
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    reload: () => set(read()),

    /** Applies one change to the latest saved book. On failure nothing changes, on screen or in storage. */
    update(change: (book: Book) => Book): SaveResult {
      const latest = read();
      if (latest.status !== 'ready') {
        set(latest);
        return { ok: false, message: latest.status === 'damaged' ? DAMAGED : NOT_SAVED };
      }
      let next: Book;
      try {
        next = change(latest.book);
      } catch (error) {
        set(latest);
        return { ok: false, message: error instanceof Error ? error.message : NOT_SAVED };
      }
      return write(next);
    },

    /** Restore or start again. A damaged copy is kept under another name first. */
    replaceAll(book: Book): SaveResult {
      const current = read();
      if (current.status === 'damaged') {
        try {
          getStorage().setItem(`${DAMAGED_PREFIX}${Date.now()}`, current.raw);
        } catch {
          return { ok: false, message: 'Nothing was changed. There is no room to keep a copy of the damaged data.' };
        }
      }
      return write(book);
    },
  };
}

export const store = createStore(() => window.localStorage);
