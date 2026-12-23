'use client';

import { useState } from 'react';
import clsx from 'clsx';
import type { Entry, Person } from '@/lib/sites/book';
import { formatDay, formatRs } from '@/lib/sites/format';
import { to } from './nav';
import { button, cardStyle, mutedText, rowLink } from './ui';
import { KIND } from './words';

const FIRST = 15;

/** Newest first. Tapping an entry opens it for editing or deleting. */
export default function EntryList({ siteId, entries, people }: { siteId: string; entries: Entry[]; people?: Person[] }) {
  const [all, setAll] = useState(false);
  const sorted = entries
    .map((entry, order) => ({ entry, order }))
    .sort((a, b) => b.entry.date.localeCompare(a.entry.date) || b.order - a.order)
    .map(({ entry }) => entry);
  const shown = all ? sorted : sorted.slice(0, FIRST);

  if (!sorted.length) return <p className={mutedText}>No entries yet.</p>;
  return (
    <>
      <p className={mutedText}>Tap an entry to change or delete it.</p>
      <ul className={clsx(cardStyle, 'divide-y divide-[#D5DAE5] overflow-hidden')}>
        {shown.map((e) => {
          const person = people?.find((p) => p.id === e.personId);
          return (
            <li key={e.id}>
              <a href={to.entry(siteId, e.id)} className={clsx(rowLink, 'flex flex-wrap justify-between gap-x-4 px-4 py-3')}>
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  <span className="font-semibold">{KIND[e.kind].short}{person && `: ${person.name}`}</span>
                  <span className={clsx('block text-sm', mutedText)}>{formatDay(e.date)}{e.note && ` · ${e.note}`}</span>
                </span>
                <span className="ml-auto font-semibold tabular-nums">{formatRs(e.amountPaise)}</span>
              </a>
            </li>
          );
        })}
      </ul>
      {sorted.length > shown.length && (
        <button type="button" className={button('plain', 'w-full')} onClick={() => setAll(true)}>Show all {sorted.length} entries</button>
      )}
    </>
  );
}
