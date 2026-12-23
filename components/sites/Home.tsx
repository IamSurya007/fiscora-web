'use client';

import { useState } from 'react';
import { say } from './say';
import { Plus } from 'lucide-react';
import clsx from 'clsx';
import { clearSample, type Book, type Site } from '@/lib/sites/book';
import { bookTotals, siteFigures } from '@/lib/sites/figures';
import { formatRs } from '@/lib/sites/format';
import { sampleSites } from '@/lib/sites/sample';
import { store } from '@/lib/sites/store';
import { BackupButton, RestoreButton } from './Backup';
import { to } from './nav';
import { button, cardStyle, Confirm, Figure, Figures, mutedText, Notice, Row, rowLink, SampleTag, Section, Title } from './ui';
import { CASH_HINT, clientBalance, count } from './words';

function SiteCard({ site }: { site: Site }) {
  const f = siteFigures(site);
  return (
    <li>
      <a href={to.site(site.id)} className={clsx(cardStyle, rowLink, 'space-y-2 p-[16px]')}>
        <div>
          <h3 className="text-lg font-bold [overflow-wrap:anywhere]">{site.name}</h3>
          <p className={clsx(mutedText, '[overflow-wrap:anywhere]')}>{site.clientName}</p>
          {site.sample && <SampleTag />}
        </div>
        <dl className="space-y-1">
          <Row label="Balance left from client" value={clientBalance(f.clientBalance)} />
          <Row label="Owed to workers and suppliers" value={formatRs(f.owed)} />
          <Row label="Cash position" value={formatRs(f.cash)} />
        </dl>
      </a>
    </li>
  );
}

function Totals({ book }: { book: Book }) {
  const { active, finished, sampleOnly, sampleLeftOut } = bookTotals(book);
  const title = `Total for ${count(active.count, 'active site')}`;
  const finishedNote = [
    finished.toCollect > 0 && `${formatRs(finished.toCollect)} to collect`,
    finished.owed > 0 && `${formatRs(finished.owed)} to pay`,
  ].filter(Boolean).join(' and ');
  return (
    <Section title={title} action={sampleOnly && <SampleTag />}>
      <Figures>
        <Figure
          label="Balance left from clients"
          value={formatRs(active.toCollect)}
          hint={active.clientsPaidExtra ? `Not reduced by ${formatRs(active.clientsPaidExtra)} that other clients have paid extra` : undefined}
        />
        <Figure
          label="Owed to workers and suppliers"
          value={formatRs(active.owed)}
          hint={active.advances ? `Not reduced by ${formatRs(active.advances)} in advances` : undefined}
        />
        <Figure label="Cash position" value={formatRs(active.cash)} bad={active.cash < 0} hint={CASH_HINT} />
      </Figures>
      {finishedNote && <p className={mutedText}>Finished sites still have {finishedNote}. This is not in the total.</p>}
      {sampleLeftOut && <p className={mutedText}>Made-up sample sites are not in the total.</p>}
    </Section>
  );
}

function SampleControl({ book }: { book: Book }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');
  const loaded = book.sites.filter((s) => s.sample).length;

  if (loaded) {
    return (
      <>
        <button type="button" className={button()} onClick={() => setAsking(true)}>Clear sample data</button>
        {asking && (
          <Confirm
            title="Clear sample data?"
            confirmLabel="Clear sample data"
            onClose={() => setAsking(false)}
            onConfirm={() => {
              const result = store.update(clearSample);
              if (!result.ok) return result.message;
              say('Sample data cleared');
            }}
          >
            <p>This deletes {count(loaded, 'made-up site')}, with anything you added to {loaded === 1 ? 'it' : 'them'}. Your own sites stay as they are.</p>
          </Confirm>
        )}
      </>
    );
  }
  return (
    <>
      <button
        type="button"
        className={button()}
        onClick={() => {
          const result = store.update((b) => ({ sites: [...b.sites, ...sampleSites()] }));
          setError(result.ok ? '' : result.message);
          if (result.ok) say('Sample data loaded');
        }}
      >
        Load sample data
      </button>
      {error && <Notice tone="error">{error}</Notice>}
    </>
  );
}

export default function Home({ book }: { book: Book }) {
  const active = book.sites.filter((s) => !s.finished);
  const finished = book.sites.filter((s) => s.finished);
  const empty = book.sites.length === 0;

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Title>All sites</Title>
        <p>
          Your entries are stored only in this browser, on this device. They are not sent anywhere. If the browser’s data is
          cleared or the device is lost, they are gone unless you saved a backup file.
        </p>
      </div>

      {empty ? (
        <div className={clsx(cardStyle, 'space-y-3 p-[16px]')}>
          <h2 className="text-lg font-bold">No sites yet</h2>
          <p>Add a site you are working on now, or load made-up sample data to look around first.</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <a href={to.newSite} className={button('primary')}><Plus size={20} aria-hidden /> Add a site</a>
            <SampleControl book={book} />
          </div>
        </div>
      ) : (
        <>
          <Totals book={book} />
          <Section title="Active sites" action={<a href={to.newSite} className={button('primary')}><Plus size={20} aria-hidden /> Add a site</a>}>
            {active.length ? (
              <ul className="space-y-3">{active.map((s) => <SiteCard key={s.id} site={s} />)}</ul>
            ) : (
              <p className={mutedText}>No active sites.</p>
            )}
          </Section>
          {finished.length > 0 && (
            <Section title="Finished sites">
              <ul className="space-y-3">{finished.map((s) => <SiteCard key={s.id} site={s} />)}</ul>
            </Section>
          )}
        </>
      )}

      <Section title="Backup and restore">
        <p>A backup is a file with all your sites and entries. Keep it somewhere safe, such as your email or another device.</p>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {!empty && <BackupButton book={book} />}
          <RestoreButton current={book} />
        </div>
      </Section>

      {!empty && (
        <Section title="Sample data">
          <p>Made-up sites for looking around. They never mix with your own totals.</p>
          <div className="flex flex-col gap-2 sm:flex-row"><SampleControl book={book} /></div>
        </Section>
      )}
    </div>
  );
}
