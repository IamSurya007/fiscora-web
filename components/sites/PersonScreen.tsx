'use client';

import { useState } from 'react';
import { say } from './say';
import clsx from 'clsx';
import { changeSite, deletePerson, type Person, type Site } from '@/lib/sites/book';
import { personFigures } from '@/lib/sites/figures';
import { formatRs } from '@/lib/sites/format';
import { store } from '@/lib/sites/store';
import EntryList from './EntryList';
import { leave, to } from './nav';
import { PhoneLink } from './SiteScreen';
import { BackLink, button, cardStyle, Confirm, mutedText, Row, SampleTag, Section, Title } from './ui';
import { ADVANCE_NOTE, count, PERSON_LABEL, personBalance } from './words';

export default function PersonScreen({ site, person }: { site: Site; person: Person }) {
  const f = personFigures(site, person);
  const entries = site.entries.filter((e) => e.personId === person.id);
  const [deleting, setDeleting] = useState(false);

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <BackLink href={to.site(site.id)}>{site.name}</BackLink>
        <div>
          <Title>{person.name}</Title>
          <p>{PERSON_LABEL[person.type]}{person.phone && <>, <PhoneLink phone={person.phone} /></>}</p>
          {site.sample && <SampleTag />}
        </div>
        <div className={clsx(cardStyle, 'space-y-3 p-[16px]')}>
          <div>
            <p className="text-xl font-bold tabular-nums">{personBalance(f.balance)}</p>
            {f.balance < 0 && <p>{ADVANCE_NOTE}</p>}
          </div>
          <dl className="space-y-1">
            <Row label="Agreed amount" value={person.agreedPaise ? formatRs(person.agreedPaise) : 'Not set'} />
            <Row label="Bills or work done" value={formatRs(f.work)} />
            <Row label="Paid" value={formatRs(f.paid)} />
          </dl>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <a href={to.add(site.id, 'paid', person.id)} className={button('primary')}>I paid them</a>
          <a href={to.add(site.id, 'work', person.id)} className={button()}>Add a bill or work done</a>
        </div>
      </div>

      <Section title="Entries"><EntryList siteId={site.id} entries={entries} /></Section>

      <Section title="This person">
        <div className="flex flex-col gap-2 sm:flex-row">
          <a href={to.editPerson(site.id, person.id)} className={button()}>Edit details</a>
          {!entries.length && <button type="button" className={button('danger')} onClick={() => setDeleting(true)}>Delete person</button>}
        </div>
        {entries.length > 0 && (
          <p className={mutedText}>To delete this person, first delete their {count(entries.length, 'entry', 'entries')}.</p>
        )}
      </Section>

      {deleting && (
        <Confirm
          title="Delete this person?"
          confirmLabel="Delete person"
          onClose={() => setDeleting(false)}
          onConfirm={() => {
            const result = store.update((b) => changeSite(b, site.id, (s) => deletePerson(s, person.id)));
            if (!result.ok) return result.message;
            say('Person deleted');
            leave(to.site(site.id));
          }}
        >
          <p><strong>{person.name}</strong> will be removed from this site.</p>
        </Confirm>
      )}
    </div>
  );
}
