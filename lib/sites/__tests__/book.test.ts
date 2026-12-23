import { describe, expect, it } from 'vitest';
import {
  addEntry, addSite, changeSite, clearSample, deletePerson, deleteSite, parseBook, putPerson, replaceEntry, serialise,
  type Book, type Site,
} from '../book';
import { bookTotals } from '../figures';
import { sampleSites } from '../sample';

const site: Site = {
  id: 's1', name: 'House', clientName: 'Client', clientPhone: '9876543210', agreedPaise: 100_05, startDate: '2026-11-01',
  people: [{ id: 'p1', name: 'Mason', type: 'worker', agreedPaise: 50_00 }],
  entries: [
    { id: 'e1', kind: 'work', amountPaise: 1, date: '2026-12-01', personId: 'p1' },
    { id: 'e2', kind: 'client_payment', amountPaise: 2, date: '2026-12-02', note: 'UPI' },
  ],
};
const book: Book = { sites: [site] };

describe('changes', () => {
  it('touches only the named site', () => {
    const two = addSite(book, { ...site, id: 's2' });
    const next = changeSite(two, 's2', (s) => ({ ...s, name: 'New' }));
    expect(next.sites.map((s) => s.name)).toEqual(['House', 'New']);
    expect(deleteSite(next, 's2')).toEqual(book);
  });
  it('refuses to change something that is gone', () => {
    expect(() => changeSite(book, 'nope', (s) => s)).toThrow('Nothing was saved');
    expect(() => replaceEntry(site, { ...site.entries[0], id: 'nope' })).toThrow('Nothing was saved');
  });
  it('keeps a person who has entries', () => {
    expect(() => deletePerson(site, 'p1')).toThrow();
    const more = putPerson(site, { id: 'p2', name: 'Shop', type: 'supplier' });
    expect(deletePerson(more, 'p2')).toEqual(site);
    expect(putPerson(site, { ...site.people[0], name: 'Raju' }).people).toHaveLength(1);
  });
  it('clears the sample without touching real sites', () => {
    const [sample] = sampleSites();
    const mixed = { sites: [sample, addEntry(site, { ...site.entries[1], id: 'e3' })] };
    expect(clearSample(mixed).sites).toEqual([mixed.sites[1]]);
  });
});

describe('parseBook', () => {
  it('reads back what it wrote', () => {
    expect(parseBook(serialise(book))).toEqual({ ok: true, book, savedAt: undefined });
    expect(parseBook(`\uFEFF${serialise(book, '2026-12-24T00:00:00Z')}`)).toMatchObject({ ok: true, book, savedAt: '2026-12-24T00:00:00Z' });
  });

  const broken = (change: (file: { sites: unknown[] } & Record<string, unknown>, s: Record<string, unknown>) => void) => {
    const file = JSON.parse(serialise(book));
    change(file, file.sites[0]);
    return parseBook(JSON.stringify(file));
  };
  type Rows = Record<string, unknown>[];

  it.each([
    ['cut-off text', () => parseBook(serialise(book).slice(0, 80))],
    ['an empty file', () => parseBook('')],
    ['null', () => parseBook('null')],
    ['another app', () => broken((f) => { f.app = 'other'; })],
    ['a newer version', () => broken((f) => { f.version = 2; })],
    ['no sites', () => broken((f) => { delete (f as Record<string, unknown>).sites; })],
    ['a site that is not an object', () => broken((f) => { f.sites = [null]; })],
    ['a fractional amount', () => broken((_, s) => { s.agreedPaise = 1.5; })],
    ['a text amount', () => broken((_, s) => { (s.entries as Rows)[0].amountPaise = '5'; })],
    ['a zero entry', () => broken((_, s) => { (s.entries as Rows)[0].amountPaise = 0; })],
    ['a negative entry', () => broken((_, s) => { (s.entries as Rows)[0].amountPaise = -5; })],
    ['an unknown entry type', () => broken((_, s) => { (s.entries as Rows)[0].kind = 'gift'; })],
    ['an unknown person', () => broken((_, s) => { (s.entries as Rows)[0].personId = 'zz'; })],
    ['a person on a client payment', () => broken((_, s) => { (s.entries as Rows)[1].personId = 'p1'; })],
    ['an impossible date', () => broken((_, s) => { s.startDate = '2026-02-31'; })],
    ['a repeated entry', () => broken((_, s) => { (s.entries as Rows)[1].id = 'e1'; })],
    ['a repeated site', () => broken((f) => { f.sites.push(f.sites[0]); })],
  ])('refuses %s', (_, parse) => {
    const result = parse();
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBeTruthy();
  });
});

describe('sample data', () => {
  it('is valid, marked as made up, and never in the future', () => {
    const sites = sampleSites(new Date(2026, 11, 24));
    expect(parseBook(serialise({ sites }))).toMatchObject({ ok: true, book: { sites } });
    expect(sites.every((s) => s.sample && s.entries.every((e) => e.date <= '2026-12-24' && e.date >= s.startDate))).toBe(true);
    const t = bookTotals({ sites });
    expect(t.active.owed).toBeGreaterThan(0);
    expect(t.active.advances).toBeGreaterThan(0);
  });
});
