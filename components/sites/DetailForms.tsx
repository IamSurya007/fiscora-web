'use client';

import { useState, type FormEvent } from 'react';
import { say } from './say';
import { addSite, changeSite, newId, PERSON_TYPES, putPerson, type Person, type PersonType, type Site } from '@/lib/sites/book';
import { isDay, paiseToInput, phoneDigits, today } from '@/lib/sites/format';
import { store } from '@/lib/sites/store';
import { leave, replaceWith, to } from './nav';
import { AmountField, button, focusFirstError, Notice, readAmount, SelectField, TextField, Title } from './ui';
import { PERSON_LABEL } from './words';

type Errors = Record<string, string | undefined>;
const any = (errors: Errors) => Object.values(errors).some(Boolean);

export const phoneError = (phone: string) =>
  phone.trim() && !phoneDigits(phone) ? 'Enter a 10-digit number, or leave it empty.' : undefined;

export function FormButtons({ onCancel, saveLabel = 'Save' }: { onCancel: () => void; saveLabel?: string }) {
  return (
    <div className="flex flex-col gap-2 pt-2 sm:flex-row">
      <button type="submit" className={button('primary', 'sm:min-w-32')}>{saveLabel}</button>
      <button type="button" className={button()} onClick={onCancel}>Cancel</button>
    </div>
  );
}

export function SiteForm({ site }: { site?: Site }) {
  const [name, setName] = useState(site?.name ?? '');
  const [clientName, setClientName] = useState(site?.clientName ?? '');
  const [clientPhone, setClientPhone] = useState(site?.clientPhone ?? '');
  const [agreed, setAgreed] = useState(site ? paiseToInput(site.agreedPaise) : '');
  const [startDate, setStartDate] = useState(site?.startDate ?? today());
  const [errors, setErrors] = useState<Errors>({});
  const [failed, setFailed] = useState('');
  const [done, setDone] = useState(false);
  const back = site ? to.site(site.id) : to.home;

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (done) return;
    const amount = readAmount(agreed, true);
    const found: Errors = {
      name: name.trim() ? undefined : 'Enter a name for the site.',
      clientName: clientName.trim() ? undefined : 'Enter the client’s name.',
      clientPhone: phoneError(clientPhone),
      agreed: 'error' in amount ? amount.error : undefined,
      startDate: isDay(startDate) ? undefined : 'Choose the start date.',
    };
    setErrors(found);
    if (any(found) || 'error' in amount) return focusFirstError(e.currentTarget);

    const details = {
      name: name.trim(), clientName: clientName.trim(), clientPhone: clientPhone.trim() || undefined, agreedPaise: amount.paise, startDate,
    };
    const id = site?.id ?? newId();
    const result = store.update((b) =>
      site ? changeSite(b, id, (s) => ({ ...s, ...details })) : addSite(b, { id, ...details, people: [], entries: [] }));
    if (!result.ok) return setFailed(result.message);
    setDone(true);
    say(site ? 'Site saved' : 'Site added');
    if (site) leave(back);
    else replaceWith(to.site(id));
  };

  return (
    <form noValidate onSubmit={submit} className="max-w-lg space-y-4">
      <Title>{site ? 'Edit site details' : 'Add a site'}</Title>
      <TextField data-first-field label="Site name" placeholder="Such as: House, MG Road" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
      <TextField label="Client name" maxLength={80} value={clientName} onChange={(e) => setClientName(e.target.value)} error={errors.clientName} />
      <TextField label="Client phone" optional type="tel" maxLength={20} hint="Used to open WhatsApp with their statement" value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} error={errors.clientPhone} />
      <AmountField label="Agreed amount" hint="What the client agreed to pay, without extras. It can be 0." value={agreed} onChange={(e) => setAgreed(e.target.value)} error={errors.agreed} />
      <TextField label="Start date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} error={errors.startDate} />
      {failed && <Notice tone="error">{failed}</Notice>}
      <FormButtons saveLabel={site ? 'Save' : 'Add site'} onCancel={() => leave(back)} />
    </form>
  );
}

export function PersonTypeField({ value, onChange }: { value: PersonType; onChange: (type: PersonType) => void }) {
  return (
    <SelectField label="Type" value={value} onChange={(e) => onChange(e.target.value as PersonType)}>
      {PERSON_TYPES.map((t) => <option key={t} value={t}>{PERSON_LABEL[t]}</option>)}
    </SelectField>
  );
}

export function PersonForm({ site, person }: { site: Site; person?: Person }) {
  const [name, setName] = useState(person?.name ?? '');
  const [type, setType] = useState<PersonType>(person?.type ?? 'worker');
  const [phone, setPhone] = useState(person?.phone ?? '');
  const [agreed, setAgreed] = useState(person?.agreedPaise ? paiseToInput(person.agreedPaise) : '');
  const [errors, setErrors] = useState<Errors>({});
  const [failed, setFailed] = useState('');
  const [done, setDone] = useState(false);
  const back = person ? to.person(site.id, person.id) : to.site(site.id);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (done) return;
    const amount = agreed.trim() ? readAmount(agreed) : { paise: undefined };
    const found: Errors = {
      name: name.trim() ? undefined : 'Enter the person’s or shop’s name.',
      phone: phoneError(phone),
      agreed: 'error' in amount ? `${amount.error} Or leave it empty.` : undefined,
    };
    setErrors(found);
    if (any(found) || 'error' in amount) return focusFirstError(e.currentTarget);

    const saved: Person = { id: person?.id ?? newId(), name: name.trim(), type, phone: phone.trim() || undefined, agreedPaise: amount.paise };
    const result = store.update((b) => changeSite(b, site.id, (s) => putPerson(s, saved)));
    if (!result.ok) return setFailed(result.message);
    setDone(true);
    say(person ? 'Person saved' : 'Person added');
    leave(back);
  };

  return (
    <form noValidate onSubmit={submit} className="max-w-lg space-y-4">
      <Title>{person ? 'Edit details' : 'Add a person'}</Title>
      <TextField data-first-field label="Name" placeholder="Person or shop" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
      <PersonTypeField value={type} onChange={setType} />
      <TextField label="Phone" optional type="tel" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} error={errors.phone} />
      <AmountField label="Agreed amount" optional hint="The full price you agreed with them, if any. It is for reference and is not counted as a cost." value={agreed} onChange={(e) => setAgreed(e.target.value)} error={errors.agreed} />
      {failed && <Notice tone="error">{failed}</Notice>}
      <FormButtons saveLabel={person ? 'Save' : 'Add person'} onCancel={() => leave(back)} />
    </form>
  );
}
