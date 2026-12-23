import type { Book, Entry, EntryKind, Person, Site } from './book';

/**
 * The one place where site money is worked out. Pure, in whole paise.
 * A payment to a person is not a cost on its own: their bill or work is.
 */
export interface PersonFigures {
  person: Person;
  work: number;
  paid: number;
  /** Bills or work done less payments. Negative means an advance. */
  balance: number;
}

export interface SiteFigures {
  agreed: number;
  extras: number;
  contractTotal: number;
  clientPaid: number;
  /** Negative means the client has paid extra. */
  clientBalance: number;
  work: number;
  paidToPeople: number;
  expenses: number;
  paidOut: number;
  cash: number;
  costs: number;
  /** Not profit: the work may be unfinished. */
  contractLessCosts: number;
  /** Positive balances only. An advance never cancels what another person is owed. */
  owed: number;
  advances: number;
  people: PersonFigures[];
}

const sum = (amounts: number[]) => amounts.reduce((a, b) => a + b, 0);
const total = (entries: Entry[], kind: EntryKind) =>
  sum(entries.filter((e) => e.kind === kind).map((e) => e.amountPaise));
const above = (n: number) => Math.max(n, 0);

export function personFigures(site: Site, person: Person): PersonFigures {
  const own = site.entries.filter((e) => e.personId === person.id);
  const work = total(own, 'work');
  const paid = total(own, 'paid');
  return { person, work, paid, balance: work - paid };
}

export function siteFigures(site: Site): SiteFigures {
  const people = site.people.map((p) => personFigures(site, p));
  const extras = total(site.entries, 'extra');
  const clientPaid = total(site.entries, 'client_payment');
  const work = total(site.entries, 'work');
  const paidToPeople = total(site.entries, 'paid');
  const expenses = total(site.entries, 'expense');
  const contractTotal = site.agreedPaise + extras;
  const paidOut = paidToPeople + expenses;
  const costs = work + expenses;
  return {
    agreed: site.agreedPaise,
    extras,
    contractTotal,
    clientPaid,
    clientBalance: contractTotal - clientPaid,
    work,
    paidToPeople,
    expenses,
    paidOut,
    cash: clientPaid - paidOut,
    costs,
    contractLessCosts: contractTotal - costs,
    owed: sum(people.map((p) => above(p.balance))),
    advances: sum(people.map((p) => above(-p.balance))),
    people,
  };
}

export interface Totals {
  count: number;
  /** Positive balances only, so one client's overpayment does not hide what another still has to pay. */
  toCollect: number;
  clientsPaidExtra: number;
  owed: number;
  advances: number;
  cash: number;
}

export function sumSites(sites: Site[]): Totals {
  const all = sites.map(siteFigures);
  return {
    count: sites.length,
    toCollect: sum(all.map((f) => above(f.clientBalance))),
    clientsPaidExtra: sum(all.map((f) => above(-f.clientBalance))),
    owed: sum(all.map((f) => f.owed)),
    advances: sum(all.map((f) => f.advances)),
    cash: sum(all.map((f) => f.cash)),
  };
}

export interface BookTotals {
  active: Totals;
  /** Finished sites can still have money to collect or pay. */
  finished: Totals;
  /** True when the figures are for made-up sites, because there are no real ones yet. */
  sampleOnly: boolean;
  /** Made-up sites left out because real ones exist. */
  sampleLeftOut: boolean;
}

/** Made-up sites never add to real money. */
export function bookTotals(book: Book): BookTotals {
  const real = book.sites.filter((s) => !s.sample);
  const sampleOnly = real.length === 0 && book.sites.length > 0;
  const counted = sampleOnly ? book.sites : real;
  return {
    active: sumSites(counted.filter((s) => !s.finished)),
    finished: sumSites(counted.filter((s) => s.finished)),
    sampleOnly,
    sampleLeftOut: !sampleOnly && real.length < book.sites.length,
  };
}
