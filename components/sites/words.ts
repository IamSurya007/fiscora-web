import type { EntryKind, PersonType } from '@/lib/sites/book';
import { formatRs } from '@/lib/sites/format';

/** The words for each figure, in one place so every screen says the same thing. */
export const PERSON_LABEL: Record<PersonType, string> = {
  worker: 'Worker',
  subcontractor: 'Subcontractor',
  supplier: 'Supplier',
};

export const KIND: Record<EntryKind, { title: string; help: string; short: string }> = {
  client_payment: { title: 'Client paid me', help: 'Money received from the client', short: 'Client paid' },
  extra: { title: 'Extra work agreed with the client', help: 'Adds to what the client has to pay', short: 'Extra work agreed' },
  work: { title: 'Bill or work done by a person', help: 'I now owe them this amount', short: 'Bill or work done' },
  paid: { title: 'I paid a person', help: 'Worker, subcontractor or supplier', short: 'I paid' },
  expense: { title: 'Other site expense', help: 'Paid directly, such as transport or hire', short: 'Site expense' },
};

export const clientBalance = (paise: number) =>
  paise < 0 ? `Client has paid ${formatRs(-paise)} extra` : formatRs(paise);

export const personBalance = (paise: number) =>
  paise < 0 ? `Advance paid ${formatRs(-paise)}` : paise > 0 ? `You owe ${formatRs(paise)}` : 'Nothing owed';

export const ADVANCE_NOTE = 'The bill for it has not been entered yet.';
export const CASH_HINT = 'Client payments less money you paid out';
export const NOT_PROFIT = 'This is not profit. The work may be unfinished and more bills may come.';

export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
