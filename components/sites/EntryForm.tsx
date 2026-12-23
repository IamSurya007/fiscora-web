'use client';

import { useState, type FormEvent } from 'react';
import { say } from './say';
import {
  addEntry, changeSite, deleteEntry, needsPerson, newId, putPerson, replaceEntry, type Entry, type EntryKind, type PersonType, type Site,
} from '@/lib/sites/book';
import { formatDay, formatRs, isDay, paiseToInput, today } from '@/lib/sites/format';
import { store } from '@/lib/sites/store';
import { FormButtons, PersonTypeField } from './DetailForms';
import { leave, to } from './nav';
import { AmountField, button, Confirm, focusFirstError, mutedText, Notice, readAmount, SelectField, TextField, Title } from './ui';
import { KIND } from './words';

const NEW_PERSON = '+new';

/** Adds an entry, or edits the one given. */
export default function EntryForm({ site, kind, personId, entry }: { site: Site; kind: EntryKind; personId?: string; entry?: Entry }) {
  const withPerson = needsPerson(kind);
  const people = site.people;
  const known = people.find((p) => p.id === (entry?.personId ?? personId));
  const firstChoice = known?.id ?? (people.length === 0 ? NEW_PERSON : people.length === 1 ? people[0].id : '');

  const [amount, setAmount] = useState(entry ? paiseToInput(entry.amountPaise) : '');
  const [person, setPerson] = useState(firstChoice);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<PersonType>('worker');
  const [date, setDate] = useState(entry?.date ?? today());
  const [note, setNote] = useState(entry?.note ?? '');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [failed, setFailed] = useState('');
  const [done, setDone] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const back = known ? to.person(site.id, known.id) : to.site(site.id);
  const adding = withPerson && person === NEW_PERSON;
  const clientSees = kind === 'client_payment' || kind === 'extra';

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (done) return;
    const read = readAmount(amount);
    const found = {
      amount: 'error' in read ? read.error : undefined,
      person: withPerson && !person ? 'Choose who this is for.' : undefined,
      newName: adding && !newName.trim() ? 'Enter the person’s or shop’s name.' : undefined,
      date: !isDay(date) ? 'Choose the date.' : date > today() && date !== entry?.date ? 'The date cannot be in the future.' : undefined,
    };
    setErrors(found);
    if (Object.values(found).some(Boolean) || 'error' in read) return focusFirstError(e.currentTarget);

    const added = adding ? { id: newId(), name: newName.trim(), type: newType } : null;
    const saved: Entry = {
      id: entry?.id ?? newId(), kind, amountPaise: read.paise, date, note: note.trim() || undefined,
      personId: withPerson ? added?.id ?? person : undefined,
    };
    const result = store.update((b) => changeSite(b, site.id, (s) => {
      const base = added ? putPerson(s, added) : s;
      if (saved.personId && !base.people.some((p) => p.id === saved.personId)) throw new Error('Not saved. This person was deleted.');
      return entry ? replaceEntry(base, saved) : addEntry(base, saved);
    }));
    if (!result.ok) return setFailed(result.message);
    setDone(true);
    say(entry ? 'Entry saved' : 'Entry added');
    leave(back);
  };

  return (
    <form noValidate onSubmit={submit} className="max-w-lg space-y-4">
      <div>
        <p className={`${mutedText} [overflow-wrap:anywhere]`}>{site.name}</p>
        <Title>{entry ? `Edit: ${KIND[kind].title}` : KIND[kind].title}</Title>
      </div>
      <AmountField data-first-field label="Amount" value={amount} onChange={(e) => setAmount(e.target.value)} error={errors.amount} />
      {withPerson && people.length > 0 && (
        <SelectField label={kind === 'paid' ? 'Who did you pay?' : 'Whose bill or work?'} value={person} onChange={(e) => setPerson(e.target.value)} error={errors.person}>
          <option value="" disabled>Choose a person</option>
          {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          <option value={NEW_PERSON}>+ Add a new person</option>
        </SelectField>
      )}
      {adding && (
        <>
          <TextField label={kind === 'paid' ? 'Name of who you paid' : 'Name of the person or shop'} maxLength={80} value={newName} onChange={(e) => setNewName(e.target.value)} error={errors.newName} />
          <PersonTypeField value={newType} onChange={setNewType} />
        </>
      )}
      <TextField label="Date" type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} error={errors.date} />
      <TextField
        label="Note"
        optional
        hint={clientSees ? 'The client sees this note on their statement.' : 'Only you see this note.'}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      {failed && <Notice tone="error">{failed}</Notice>}
      <FormButtons onCancel={() => leave(back)} />
      {entry && (
        <div className="border-t border-[#B9C0D0] pt-4">
          <button type="button" className={button('danger', 'w-full sm:w-auto')} onClick={() => setDeleting(true)}>Delete this entry</button>
        </div>
      )}
      {entry && deleting && (
        <Confirm
          title="Delete this entry?"
          confirmLabel="Delete entry"
          onClose={() => setDeleting(false)}
          onConfirm={() => {
            const result = store.update((b) => changeSite(b, site.id, (s) => deleteEntry(s, entry.id)));
            if (!result.ok) return result.message;
            say('Entry deleted');
            leave(back);
          }}
        >
          <p>{KIND[kind].short}: <strong>{formatRs(entry.amountPaise)}</strong> on {formatDay(entry.date)}. This cannot be undone.</p>
        </Confirm>
      )}
    </form>
  );
}
