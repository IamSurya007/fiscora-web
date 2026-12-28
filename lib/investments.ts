import type { Investment } from '@/types';
import { sumAmounts, toPaise } from './amount';
import { daysUntil, istDate, istToday, shortDay } from './dates';
import { emiDueDate } from './emi';

export const investmentTypes = [
  { value: 'RD', label: 'Recurring deposit' },
  { value: 'FD', label: 'Fixed deposit' },
  { value: 'SIP', label: 'SIP' },
  { value: 'MF', label: 'Mutual fund' },
  { value: 'PPF', label: 'PPF' },
  { value: 'OTHER', label: 'Other' },
] as const;

const shortNames: Record<string, string> = { RD: 'RD', FD: 'Fixed deposit', SIP: 'SIP', MF: 'Mutual fund', PPF: 'PPF' };
export const typeName = (type: string) => shortNames[type] ?? 'Investment';

export const investmentTitle = (inv: Investment) => inv.name || inv.institution || typeName(inv.type);

export const isMonthly = (inv: Pick<Investment, 'monthlyAmount'>) => (inv.monthlyAmount ?? 0) > 0;
export const isFund = (type: string) => type === 'SIP' || type === 'MF';
const hasValue = (inv: Investment) => typeof inv.currentValue === 'number';

/** Dates such as 31 Jan plus one month end on the last day of February. */
export const addMonths = (ymd: string, months: number) => emiDueDate(ymd, months);

/** Whole months from one date to a later one. */
function monthsBetween(from: string, to: string): number {
  let n = (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7));
  while (n > 0 && addMonths(from, n) > to) n--;
  return Math.max(0, n);
}

/** Instalment dates from the start until today, never more than the plan has. */
export function monthsSoFar(inv: Investment, now: Date = new Date()): number {
  const start = inv.startDate ? istDate(inv.startDate) : '';
  const today = istToday(now);
  if (!start || start > today) return 0;
  return Math.min(monthsBetween(start, today) + 1, inv.durationMonths ?? Infinity);
}

/** "2 yr 2 mo left", "19 days left" */
export function timeLeft(maturityDate: string, now: Date = new Date()): string {
  const days = daysUntil(maturityDate, now);
  const months = monthsBetween(istToday(now), istDate(maturityDate));
  if (months < 1) return `${Math.max(0, days)} day${days === 1 ? '' : 's'} left`;
  const years = Math.floor(months / 12);
  return `${[years && `${years} yr`, months % 12 && `${months % 12} mo`].filter(Boolean).join(' ')} left`;
}

export const isMatured = (inv: Investment, now: Date = new Date()) => !!inv.maturityDate && daysUntil(inv.maturityDate, now) <= 0;

/** What a card says about an investment. Money is kept as numbers so it can be hidden. */
export interface InvestmentCard {
  amount: number;
  word: string;
  /** 0 to 100, or undefined for no bar. */
  bar?: number;
  /** "Month 21 of 120", "2 yr 2 mo left" */
  progress?: string;
  /** The amount and words on the right of the line. */
  extra?: { amount: number; before?: string; after?: string; on?: number };
  note?: string;
  /** "Matures in 19 days" */
  soon?: string;
  /** The current value can be added or changed. */
  value?: 'add' | 'update';
  matured: boolean;
}

export function investmentCard(inv: Investment, now: Date = new Date()): InvestmentCard {
  const monthly = isMonthly(inv);
  const principal = inv.principal ?? 0;
  const maturity = inv.maturityAmount ?? 0;
  const end = inv.maturityDate;
  const matured = isMatured(inv, now);
  const canValue = !['RD', 'FD'].includes(inv.type);
  const valued = canValue && hasValue(inv);
  const value = canValue ? (valued ? 'update' : 'add') : undefined;

  const amount = valued
    ? { amount: inv.currentValue!, word: 'current value' }
    : monthly
      ? { amount: inv.monthlyAmount!, word: 'a month' }
      : { amount: principal, word: isFund(inv.type) ? 'put in' : 'deposited' };

  if (matured) {
    const on = shortDay(end, now);
    // A fund has no fixed amount at the end, so an estimate is never shown as if it arrived.
    if (isFund(inv.type)) return { ...amount, note: `Ended on ${on}.`, matured, value };
    return {
      ...(maturity > 0 ? { amount: maturity, word: 'at maturity' } : amount),
      note: `Matured on ${on}. Check that it reached your account.`,
      matured,
    };
  }

  const days = end ? daysUntil(end, now) : null;
  const soon = days !== null && days <= 30 ? `Matures in ${days} day${days === 1 ? '' : 's'}` : undefined;
  const base = { ...amount, soon, matured, value } as const;

  if (monthly) {
    const total = inv.durationMonths ?? 0;
    const months = monthsSoFar(inv, now);
    return {
      ...base,
      bar: total > 0 ? (months / total) * 100 : undefined,
      progress: total > 0 ? `Month ${months} of ${total}` : undefined,
      ...(!canValue
        ? maturity > 0 && { extra: { amount: maturity, after: 'at maturity' } }
        : valued
          ? { extra: { amount: inv.monthlyAmount!, after: 'a month' } }
          : { note: 'No current value yet' }),
    };
  }

  const start = inv.startDate ? istDate(inv.startDate) : '';
  const span = start && end ? daysUntil(end, new Date(`${start}T00:00:00+05:30`)) : 0;
  const time = {
    ...base,
    bar: span > 0 && days !== null ? Math.min(100, Math.max(0, ((span - days) / span) * 100)) : undefined,
    progress: end && !soon ? timeLeft(end, now) : undefined,
  };
  if (valued) {
    const change = toPaise(inv.currentValue! - principal);
    return change === 0
      ? { ...time, progress: undefined, note: 'Same as you put in' }
      : { ...time, progress: undefined, extra: { amount: Math.abs(change), before: change > 0 ? 'Up' : 'Down', on: principal } };
  }
  if (isFund(inv.type)) return { ...time, note: 'No current value yet' };
  return maturity > 0 && maturity !== principal
    ? { ...time, extra: { amount: maturity, after: 'at maturity' }, value: undefined }
    : { ...time, note: 'No maturity amount', value: undefined };
}

export function investmentGroups(list: Investment[], now: Date = new Date()) {
  const byEnd = (a: Investment, b: Investment) => (istDate(a.maturityDate ?? '') || '9999').localeCompare(istDate(b.maturityDate ?? '') || '9999');
  return {
    matured: list.filter((i) => isMatured(i, now)).sort(byEnd),
    active: list.filter((i) => !isMatured(i, now)).sort(byEnd),
  };
}

export function investmentSummary(list: Investment[], now: Date = new Date()) {
  const { active } = investmentGroups(list, now);
  return {
    deposits: sumAmounts(active.filter((i) => !isMonthly(i) && !hasValue(i)).map((i) => i.principal ?? 0)),
    monthly: sumAmounts(active.map((i) => i.monthlyAmount ?? 0)),
    next: active.find((i) => i.maturityDate && !isFund(i.type) && (!isMonthly(i) || i.type === 'RD')),
  };
}

/** What monthly payments grow to: funds compound monthly, an RD is quoted with simple interest. Same as the phone app. */
export function maturityValue(type: string, monthly: number, months: number, yearlyRate: number): number {
  if (!(monthly > 0) || !(months > 0)) return 0;
  const r = yearlyRate / 1200;
  if (r === 0) return toPaise(monthly * months);
  if (isFund(type)) return toPaise(monthly * (((1 + r) ** months - 1) / r) * (1 + r));
  return toPaise(monthly * months * (1 + (r * (months + 1)) / 2));
}

/** The yearly rate behind a maturity amount, for records from the phone, which keeps only the result. */
export function rateBehind(type: string, monthly: number, months: number, maturity: number): number | undefined {
  const at = (rate: number) => maturityValue(type, monthly, months, rate);
  if (!(monthly > 0) || !(months > 0) || maturity <= at(0) || maturity > at(100)) return undefined;
  let low = 0;
  let high = 100;
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    if (at(mid) < maturity) low = mid;
    else high = mid;
  }
  return Math.round(high * 100) / 100 || undefined;
}
