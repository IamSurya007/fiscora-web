'use client';

import { useState } from 'react';
import { say } from './say';
import clsx from 'clsx';
import { ChevronRight, FileLock2, FileText, Plus } from 'lucide-react';
import { changeSite, deleteSite, ENTRY_KINDS, type Site } from '@/lib/sites/book';
import { siteFigures } from '@/lib/sites/figures';
import { formatDay, formatRs, phoneDigits } from '@/lib/sites/format';
import { store } from '@/lib/sites/store';
import EntryList from './EntryList';
import { replaceWith, to } from './nav';
import {
  BackLink, button, cardStyle, Confirm, Figure, Figures, linkStyle, mutedText, Notice, Row, rowLink, SampleTag, Section, Title,
} from './ui';
import { CASH_HINT, clientBalance, count, KIND, NOT_PROFIT, PERSON_LABEL, personBalance } from './words';

export function PhoneLink({ phone }: { phone: string }) {
  const digits = phoneDigits(phone);
  return digits ? <a href={`tel:+${digits}`} className={linkStyle}>{phone}</a> : <>{phone}</>;
}

export default function SiteScreen({ site }: { site: Site }) {
  const f = siteFigures(site);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const setFinished = (finished: boolean) => {
    const result = store.update((b) => changeSite(b, site.id, (s) => ({ ...s, finished: finished || undefined })));
    setError(result.ok ? '' : result.message);
    if (result.ok) say(finished ? 'Site marked as finished' : 'Site is active again');
  };

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <BackLink href={to.home}>All sites</BackLink>
        <div>
          <Title>{site.name}</Title>
          <p className="[overflow-wrap:anywhere]">
            Client: {site.clientName}{site.clientPhone && <>, <PhoneLink phone={site.clientPhone} /></>}
          </p>
          <p className={mutedText}>Started {formatDay(site.startDate)}</p>
          {site.sample && <SampleTag />}
        </div>
        {site.finished && <Notice>This site is finished. It is not in the total for active sites.</Notice>}
        <Figures>
          <Figure
            label="Balance left from client"
            value={clientBalance(f.clientBalance)}
            hint={`Contract total ${formatRs(f.contractTotal)}, paid ${formatRs(f.clientPaid)}`}
          />
          <Figure
            label="Owed to workers and suppliers"
            value={formatRs(f.owed)}
            hint={f.advances ? `Not reduced by ${formatRs(f.advances)} in advances` : undefined}
          />
          <Figure label="Cash position" value={formatRs(f.cash)} bad={f.cash < 0} hint={CASH_HINT} />
        </Figures>
      </div>

      <Section title="Add an entry">
        <ul className="grid gap-2 sm:grid-cols-2">
          {ENTRY_KINDS.map((kind) => (
            <li key={kind}>
              <a href={to.add(site.id, kind)} className={button('plain', 'h-full w-full !justify-start text-left')}>
                <Plus size={20} aria-hidden className="shrink-0 text-[#2460C0]" />
                <span>{KIND[kind].title}<span className={clsx('block text-sm font-normal', mutedText)}>{KIND[kind].help}</span></span>
              </a>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Workers and suppliers" action={<a href={to.newPerson(site.id)} className={button()}><Plus size={20} aria-hidden /> Add a person</a>}>
        {f.people.length ? (
          <ul className={clsx(cardStyle, 'divide-y divide-[#D5DAE5] overflow-hidden')}>
            {f.people.map(({ person, balance }) => (
              <li key={person.id}>
                <a href={to.person(site.id, person.id)} className={clsx(rowLink, 'flex items-center gap-2 py-3 pl-4 pr-2')}>
                  <span className="flex min-w-0 flex-1 flex-wrap justify-between gap-x-4">
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                      <span className="font-semibold">{person.name}</span>
                      <span className={clsx('block text-sm', mutedText)}>{PERSON_LABEL[person.type]}</span>
                    </span>
                    <span className="ml-auto text-right font-semibold tabular-nums">{personBalance(balance)}</span>
                  </span>
                  <ChevronRight size={18} aria-hidden className="shrink-0 text-[#5B6480]" />
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className={mutedText}>No one yet. Add a worker, subcontractor or supplier to track what you owe them.</p>
        )}
      </Section>

      <Section title="Statements">
        <div className="flex flex-col gap-2 sm:flex-row">
          <a href={to.client(site.id)} className={button()}><FileText size={20} aria-hidden /> Client statement</a>
          <a href={to.owner(site.id)} className={button()}><FileLock2 size={20} aria-hidden /> Owner’s statement (private)</a>
        </div>
      </Section>

      <Section title="Entries"><EntryList siteId={site.id} entries={site.entries} people={site.people} /></Section>

      <Section title="All figures">
        <SiteFigureRows site={site} className={clsx(cardStyle, 'p-[16px]')} />
      </Section>

      <Section title="This site">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <a href={to.editSite(site.id)} className={button()}>Edit site details</a>
          <button type="button" className={button()} onClick={() => setFinished(!site.finished)}>
            {site.finished ? 'Make it active again' : 'Mark as finished'}
          </button>
          <button type="button" className={button('danger')} onClick={() => setDeleting(true)}>Delete site</button>
        </div>
        {error && <Notice tone="error">{error}</Notice>}
      </Section>

      {deleting && (
        <Confirm
          title="Delete this site?"
          confirmLabel="Delete site"
          onClose={() => setDeleting(false)}
          onConfirm={() => {
            const result = store.update((b) => deleteSite(b, site.id));
            if (!result.ok) return result.message;
            say('Site deleted');
            replaceWith(to.home);
          }}
        >
          <p>
            <strong>{site.name}</strong> will be deleted with {count(site.people.length, 'person', 'people')} and{' '}
            {count(site.entries.length, 'entry', 'entries')}. This cannot be undone.
          </p>
          {!site.finished && <p>If the work is done, you can mark the site as finished instead and keep its record.</p>}
        </Confirm>
      )}
    </div>
  );
}

/** Every figure for the owner, used here and on the private statement. */
export function SiteFigureRows({ site, className }: { site: Site; className?: string }) {
  const f = siteFigures(site);
  const groups = [
    [['Agreed amount', f.agreed], ['Extra work agreed', f.extras], ['Contract total', f.contractTotal]],
    [['Client payments', f.clientPaid], ['Balance left from client', f.clientBalance]],
    [['Payments to people', f.paidToPeople], ['Other site expenses', f.expenses], ['Paid out', f.paidOut], ['Cash position', f.cash]],
    [['Owed to workers and suppliers', f.owed], ['Advances paid', f.advances]],
    [['Bills or work done', f.work], ['Other site expenses', f.expenses], ['Costs so far', f.costs]],
    [['Contract total less costs so far', f.contractLessCosts]],
  ] as [string, number][][];
  const strong = ['Contract total', 'Balance left from client', 'Cash position', 'Owed to workers and suppliers', 'Costs so far', 'Contract total less costs so far'];
  return (
    <div className={className}>
      <div className="divide-y divide-[#D5DAE5]">
        {groups.map((rows) => (
          <dl key={rows[0][0]} className="space-y-1 py-2 first:pt-0">
            {rows.map(([label, value]) => (
              <Row
                key={label}
                label={label}
                value={label === 'Balance left from client' ? clientBalance(value) : formatRs(value)}
                strong={strong.includes(label)}
              />
            ))}
          </dl>
        ))}
      </div>
      <p className={clsx('text-sm', mutedText)}>{NOT_PROFIT}</p>
    </div>
  );
}
