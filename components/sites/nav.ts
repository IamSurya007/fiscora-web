import { useEffect, useSyncExternalStore } from 'react';

/**
 * Screens are chosen by the URL hash, so moving between them never needs the
 * network and the phone's Back button works.
 */
const enc = encodeURIComponent;
const sitePath = (siteId: string) => `#/site/${enc(siteId)}`;

export const to = {
  home: '#/',
  newSite: '#/new-site',
  site: sitePath,
  editSite: (siteId: string) => `${sitePath(siteId)}/edit`,
  client: (siteId: string) => `${sitePath(siteId)}/client-statement`,
  owner: (siteId: string) => `${sitePath(siteId)}/owner-statement`,
  newPerson: (siteId: string) => `${sitePath(siteId)}/new-person`,
  person: (siteId: string, personId: string) => `${sitePath(siteId)}/person/${enc(personId)}`,
  editPerson: (siteId: string, personId: string) => `${sitePath(siteId)}/person/${enc(personId)}/edit`,
  add: (siteId: string, kind: string, personId?: string) =>
    `${sitePath(siteId)}/add/${kind}${personId ? `/${enc(personId)}` : ''}`,
  entry: (siteId: string, entryId: string) => `${sitePath(siteId)}/entry/${enc(entryId)}`,
};

/** "#/site/ab/edit" -> ["site", "ab", "edit"] */
export function hashParts(hash: string): string[] {
  try {
    return hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return ['unknown'];
  }
}

let movedInside = false;
let returning = false;
const scrolls = new Map<string, number>();

function subscribe(onChange: () => void) {
  const handle = (e: HashChangeEvent) => {
    movedInside = true;
    scrolls.set(new URL(e.oldURL).hash, window.scrollY);
    onChange();
  };
  window.addEventListener('hashchange', handle);
  return () => window.removeEventListener('hashchange', handle);
}

/** The current hash. Call once, at the top of the app. */
export function useHash(): string {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => '');

  // A new screen starts at its top (or where the user left it, after a form),
  // with focus on its first field or its heading so a screen reader follows.
  useEffect(() => {
    if (!movedInside) return;
    window.scrollTo(0, returning ? (scrolls.get(hash) ?? 0) : 0);
    returning = false;
    const target =
      document.querySelector<HTMLElement>('[data-first-field]') ?? document.querySelector<HTMLElement>('main h1');
    target?.focus({ preventScroll: true });
  }, [hash]);

  return hash;
}

/** Closes a form: back to where the user came from, or to `fallback` when the form was opened directly. */
export function leave(fallback: string) {
  returning = true;
  if (movedInside) window.history.back();
  else replaceWith(fallback);
}

/** Moves on without leaving the current screen in the history. */
export const replaceWith = (hash: string) => window.location.replace(hash);
