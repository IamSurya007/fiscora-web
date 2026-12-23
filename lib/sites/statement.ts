import type { EntryKind, Site } from './book';
import { siteFigures } from './figures';
import { formatDay, formatRs } from './format';

export interface StatementLine {
  id: string;
  date: string;
  note?: string;
  amount: number;
}

/**
 * All a client may see. The client page and the WhatsApp text are built from
 * this and never from the site itself, so costs, workers and suppliers cannot leak.
 */
export interface ClientStatement {
  siteName: string;
  clientName: string;
  sample: boolean;
  startDate: string;
  agreed: number;
  extras: StatementLine[];
  contractTotal: number;
  payments: StatementLine[];
  paid: number;
  balance: number;
}

/** Oldest first; entries on the same day keep the order they were added. */
export function linesOf(site: Site, kind: EntryKind, personId?: string): StatementLine[] {
  return site.entries
    .filter((e) => e.kind === kind && e.personId === personId)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(({ id, date, note, amountPaise }) => ({ id, date, note, amount: amountPaise }));
}

export function clientStatement(site: Site): ClientStatement {
  const f = siteFigures(site);
  return {
    siteName: site.name,
    clientName: site.clientName,
    sample: !!site.sample,
    startDate: site.startDate,
    agreed: f.agreed,
    extras: linesOf(site, 'extra'),
    contractTotal: f.contractTotal,
    payments: linesOf(site, 'client_payment'),
    paid: f.clientPaid,
    balance: f.clientBalance,
  };
}

/** Long lists would make a link WhatsApp cannot open, so older lines are added up. */
const MAX_LINES = 12;

function listLines(lines: StatementLine[], what: string): string[] {
  const older = lines.slice(0, Math.max(lines.length - MAX_LINES, 0));
  const shown = lines.slice(older.length).map((l) => `- ${formatDay(l.date)}: ${formatRs(l.amount)}${l.note ? ` (${l.note})` : ''}`);
  if (!older.length) return shown;
  return [`- ${older.length} earlier ${what}: ${formatRs(older.reduce((sum, l) => sum + l.amount, 0))}`, ...shown];
}

export function whatsappText(s: ClientStatement, upTo: string): string {
  const lines = [
    ...(s.sample ? ['SAMPLE: made-up site, people and amounts', ''] : []),
    `Statement for ${s.siteName}`,
    `Client: ${s.clientName}`,
    `Up to ${formatDay(upTo)}`,
    '',
    `Agreed amount: ${formatRs(s.agreed)}`,
    ...(s.extras.length ? ['Extra work agreed:', ...listLines(s.extras, 'extras')] : []),
    `Contract total: ${formatRs(s.contractTotal)}`,
    '',
    ...(s.payments.length ? ['Payments received:', ...listLines(s.payments, 'payments')] : []),
    `Total paid: ${formatRs(s.paid)}`,
    '',
    s.balance < 0 ? `Client has paid ${formatRs(-s.balance)} extra` : `Balance left to pay: ${formatRs(s.balance)}`,
  ];
  // Plain spaces: some phones show a no-break space as a box.
  return lines.join('\n').replaceAll('\u00A0', ' ');
}

export const whatsappShareLink = (text: string, phone?: string | null) =>
  `https://wa.me/${phone ?? ''}?text=${encodeURIComponent(text)}`;
