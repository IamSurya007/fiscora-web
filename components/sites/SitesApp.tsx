'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { ENTRY_KINDS, type Book } from '@/lib/sites/book';
import { STORAGE_KEY, store, type StoreState } from '@/lib/sites/store';
import { hashParts, to, useHash } from './nav';
import { BackLink, linkStyle, mutedText, Notice, Title } from './ui';
import Home from './Home';
import SiteScreen from './SiteScreen';
import PersonScreen from './PersonScreen';
import { PersonForm, SiteForm } from './DetailForms';
import EntryForm from './EntryForm';
import { ClientStatementScreen, OwnerStatementScreen } from './Statements';
import Damaged from './Damaged';

const LOADING: StoreState = { status: 'loading' };

function NotFound({ siteId }: { siteId?: string }) {
  return (
    <div className="space-y-4">
      <Title>This is not here</Title>
      <p>It may have been deleted, or it was saved in a different browser or phone.</p>
      <BackLink href={siteId ? to.site(siteId) : to.home}>{siteId ? 'Back to the site' : 'All sites'}</BackLink>
    </div>
  );
}

function Screen({ book, hash }: { book: Book; hash: string }) {
  const [area, siteId, page, a, b] = hashParts(hash);
  if (!area) return <Home book={book} />;
  if (area === 'new-site') return <SiteForm />;

  const site = area === 'site' ? book.sites.find((s) => s.id === siteId) : undefined;
  if (!site) return <NotFound />;

  switch (page) {
    case undefined: return <SiteScreen site={site} />;
    case 'edit': return <SiteForm site={site} />;
    case 'client-statement': return <ClientStatementScreen site={site} />;
    case 'owner-statement': return <OwnerStatementScreen site={site} />;
    case 'new-person': return <PersonForm site={site} />;
    case 'person': {
      const person = site.people.find((p) => p.id === a);
      if (person) return b === 'edit' ? <PersonForm site={site} person={person} /> : <PersonScreen site={site} person={person} />;
      break;
    }
    case 'add': {
      const kind = ENTRY_KINDS.find((k) => k === a);
      if (kind) return <EntryForm site={site} kind={kind} personId={b} />;
      break;
    }
    case 'entry': {
      const entry = site.entries.find((e) => e.id === a);
      if (entry) return <EntryForm site={site} kind={entry.kind} entry={entry} />;
      break;
    }
  }
  return <NotFound siteId={site.id} />;
}

export default function SitesApp() {
  const state = useSyncExternalStore(store.subscribe, store.getState, () => LOADING);
  const hash = useHash();

  useEffect(() => {
    store.reload();
    // Another tab saved something. `key` is null when all storage was cleared.
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === null) store.reload();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  return (
    <div className="min-h-screen text-base leading-normal text-[#0D1B3E] print:bg-white">
      <header className="border-b border-[#D5DAE5] bg-white print:hidden">
        <div className="mx-auto max-w-3xl px-[16px] py-3">
          <a href={to.home} className={linkStyle}>Site money book</a>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-[16px] pb-16 pt-4 print:max-w-none print:p-0">
        {state.status === 'loading' && <p className={mutedText}>Opening your book…</p>}
        {state.status === 'blocked' && (
          <div className="space-y-4">
            <Title>This browser is not letting the book save</Title>
            <Notice tone="error">
              Entries are kept in the browser’s own storage, which is turned off here. Leave private browsing, or allow site data
              for this page, then open it again. Nothing has been deleted.
            </Notice>
          </div>
        )}
        {state.status === 'damaged' && <Damaged raw={state.raw} reason={state.reason} />}
        {/* The key gives every screen, and every form, a fresh start. */}
        {state.status === 'ready' && <Screen key={hash} book={state.book} hash={hash} />}
      </main>
    </div>
  );
}
