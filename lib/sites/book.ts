import { isDay } from './format';

/** Everything the site money book stores. Amounts are whole paise. */
export type PersonType = 'worker' | 'subcontractor' | 'supplier';
export type EntryKind = 'client_payment' | 'extra' | 'work' | 'paid' | 'expense';

export interface Person {
  id: string;
  name: string;
  type: PersonType;
  phone?: string;
  agreedPaise?: number;
}

export interface Entry {
  id: string;
  kind: EntryKind;
  amountPaise: number;
  /** YYYY-MM-DD, as written on the calendar where the entry was made. */
  date: string;
  note?: string;
  /** Set for `work` and `paid` only. */
  personId?: string;
}

export interface Site {
  id: string;
  name: string;
  clientName: string;
  clientPhone?: string;
  agreedPaise: number;
  startDate: string;
  finished?: boolean;
  /** Made-up demo data, never mixed into real totals. */
  sample?: boolean;
  people: Person[];
  /** In the order they were added. */
  entries: Entry[];
}

export interface Book {
  sites: Site[];
}

export const EMPTY_BOOK: Book = { sites: [] };
export const PERSON_TYPES: PersonType[] = ['worker', 'subcontractor', 'supplier'];
export const ENTRY_KINDS: EntryKind[] = ['client_payment', 'extra', 'work', 'paid', 'expense'];
/** Rs 100 crore. Catches slips of the thumb and keeps sums exact. */
export const MAX_PAISE = 1_000_000_000_00;

export const needsPerson = (kind: EntryKind) => kind === 'work' || kind === 'paid';

/** crypto.randomUUID only exists on https pages; this also works on a phone opening a plain local address. */
export function newId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
}

// ---- Changes. Each returns a new book, or throws if its target is gone (e.g. deleted in another tab).

export class MissingError extends Error {
  constructor() {
    super('This was deleted, perhaps in another tab. Nothing was saved.');
  }
}

export const addSite = (book: Book, site: Site): Book => ({ sites: [...book.sites, site] });

export function changeSite(book: Book, siteId: string, change: (site: Site) => Site): Book {
  if (!book.sites.some((s) => s.id === siteId)) throw new MissingError();
  return { sites: book.sites.map((s) => (s.id === siteId ? change(s) : s)) };
}

export const deleteSite = (book: Book, siteId: string): Book => ({ sites: book.sites.filter((s) => s.id !== siteId) });

/** Adds the person, or replaces the one with the same id. */
export function putPerson(site: Site, person: Person): Site {
  const known = site.people.some((p) => p.id === person.id);
  return { ...site, people: known ? site.people.map((p) => (p.id === person.id ? person : p)) : [...site.people, person] };
}

/** A person with entries stays, because removing them would change the site's figures. */
export function deletePerson(site: Site, personId: string): Site {
  if (site.entries.some((e) => e.personId === personId)) throw new Error('Delete this person’s entries first.');
  return { ...site, people: site.people.filter((p) => p.id !== personId) };
}

export const addEntry = (site: Site, entry: Entry): Site => ({ ...site, entries: [...site.entries, entry] });

export function replaceEntry(site: Site, entry: Entry): Site {
  if (!site.entries.some((e) => e.id === entry.id)) throw new MissingError();
  return { ...site, entries: site.entries.map((e) => (e.id === entry.id ? entry : e)) };
}

export const deleteEntry = (site: Site, entryId: string): Site => ({
  ...site,
  entries: site.entries.filter((e) => e.id !== entryId),
});

export const clearSample = (book: Book): Book => ({ sites: book.sites.filter((s) => !s.sample) });

// ---- Reading and writing. The browser copy and the backup file use the same format.

const APP = 'site-money-book';
const VERSION = 1;

export type ParseResult = { ok: true; book: Book; savedAt?: string } | { ok: false; reason: string };

export const serialise = (book: Book, savedAt?: string): string =>
  JSON.stringify({ app: APP, version: VERSION, ...(savedAt && { savedAt }), sites: book.sites }, null, savedAt ? 2 : undefined);

class BadBook extends Error {}

type Raw = Record<string, unknown>;

function record(value: unknown, what: string): Raw {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new BadBook(`${what} is not readable`);
  return value as Raw;
}

function list(value: unknown, what: string): unknown[] {
  if (!Array.isArray(value)) throw new BadBook(`${what} is missing`);
  return value;
}

function text(value: unknown, what: string): string {
  if (typeof value !== 'string' || !value.trim() || value.length > 1000) throw new BadBook(`${what} is missing or not valid`);
  return value;
}

const optionalText = (value: unknown, what: string) => (value === undefined ? undefined : text(value, what));

function paise(value: unknown, what: string, min: 0 | 1): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > MAX_PAISE) {
    throw new BadBook(`${what} is not a valid amount`);
  }
  return value;
}

function day(value: unknown, what: string): string {
  if (typeof value !== 'string' || !isDay(value)) throw new BadBook(`${what} is not a valid date`);
  return value;
}

function oneOf<T extends string>(value: unknown, allowed: T[], what: string): T {
  if (!allowed.includes(value as T)) throw new BadBook(`${what} is not known`);
  return value as T;
}

function flag(value: unknown, what: string): boolean {
  if (value !== undefined && typeof value !== 'boolean') throw new BadBook(`${what} is not valid`);
  return value === true;
}

function unique(items: { id: string }[], what: string) {
  if (new Set(items.map((i) => i.id)).size !== items.length) throw new BadBook(`Two ${what} have the same id`);
}

/** Drops keys whose value is undefined, so a saved and re-read book is identical. */
const compact = <T extends object>(value: T): T =>
  Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;

function readPerson(value: unknown): Person {
  const p = record(value, 'A person');
  const name = text(p.name, 'A person’s name');
  return compact({
    id: text(p.id, `The id of ${name}`),
    name,
    type: oneOf(p.type, PERSON_TYPES, `The type of ${name}`),
    phone: optionalText(p.phone, `The phone of ${name}`),
    agreedPaise: p.agreedPaise === undefined ? undefined : paise(p.agreedPaise, `The agreed amount of ${name}`, 1),
  });
}

function readEntry(value: unknown, people: Set<string>): Entry {
  const e = record(value, 'An entry');
  const kind = oneOf(e.kind, ENTRY_KINDS, 'An entry’s type');
  if (needsPerson(kind) ? !people.has(e.personId as string) : e.personId !== undefined) {
    throw new BadBook('An entry does not match its person');
  }
  return compact({
    id: text(e.id, 'An entry’s id'),
    kind,
    amountPaise: paise(e.amountPaise, 'An entry’s amount', 1),
    date: day(e.date, 'An entry’s date'),
    note: optionalText(e.note, 'An entry’s note'),
    personId: e.personId as string | undefined,
  });
}

function readSite(value: unknown): Site {
  const s = record(value, 'A site');
  const name = text(s.name, 'A site’s name');
  const people = list(s.people, `The people list of ${name}`).map(readPerson);
  unique(people, 'people');
  const ids = new Set(people.map((p) => p.id));
  const entries = list(s.entries, `The entry list of ${name}`).map((e) => readEntry(e, ids));
  unique(entries, 'entries');
  return compact({
    id: text(s.id, `The id of ${name}`),
    name,
    clientName: text(s.clientName, `The client name of ${name}`),
    clientPhone: optionalText(s.clientPhone, `The client phone of ${name}`),
    agreedPaise: paise(s.agreedPaise, `The agreed amount of ${name}`, 0),
    startDate: day(s.startDate, `The start date of ${name}`),
    finished: flag(s.finished, `The status of ${name}`) || undefined,
    sample: flag(s.sample, `The sample mark of ${name}`) || undefined,
    people,
    entries,
  });
}

/** Reads a whole book or none of it, so a damaged one never shows partly wrong figures. */
export function parseBook(raw: string): ParseResult {
  let value: unknown;
  try {
    value = JSON.parse(raw.replace(/^\uFEFF/, ''));
  } catch {
    return { ok: false, reason: 'It is damaged, or is not a Site money book file' };
  }
  try {
    const file = record(value, 'The file');
    if (file.app !== APP) throw new BadBook('It was not made by Site money book');
    if (typeof file.version === 'number' && file.version > VERSION) {
      throw new BadBook('It was made by a newer version of Site money book');
    }
    if (file.version !== VERSION) throw new BadBook('Its version is not known');
    const sites = list(file.sites, 'The site list').map(readSite);
    unique(sites, 'sites');
    return { ok: true, book: { sites }, savedAt: typeof file.savedAt === 'string' ? file.savedAt : undefined };
  } catch (error) {
    if (error instanceof BadBook) return { ok: false, reason: error.message };
    throw error;
  }
}
