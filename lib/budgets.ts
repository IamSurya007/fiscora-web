import type { BudgetStatus } from '@/types';
import { sumAmounts, toPaise } from './amount';
import { istMonth, istToday } from './dates';

/** What may be spent this month: the limit plus or minus what earlier months left. */
export const availableOf = (b: BudgetStatus) => b.available ?? b.limit;

export type BudgetState = 'none' | 'left' | 'near' | 'used' | 'over';

/** The API calls a budget exceeded at exactly 100%, and with no limit at all; here only going past it is over. */
export function budgetLine(b: BudgetStatus) {
  const available = availableOf(b);
  if (!(b.limit > 0)) return { state: 'none' as BudgetState, amount: b.spent, word: 'spent', pct: 0, available };
  const left = toPaise(available - b.spent);
  const pct = available > 0 ? (b.spent / available) * 100 : 100;
  const state: BudgetState = left < 0 ? 'over' : left === 0 ? 'used' : pct >= 80 ? 'near' : 'left';
  const word = { left: 'left', near: 'nearly used', used: 'used up', over: 'over' }[state];
  return { state, amount: Math.abs(left), word, pct, available };
}

export function carryText(b: BudgetStatus): { before: string; amount: number; after: string } | null {
  if (!b.rollover || !b.carry || !(b.limit > 0)) return null;
  return b.carry > 0
    ? { before: 'Includes ', amount: b.carry, after: ' left from earlier months' }
    : { before: '', amount: -b.carry, after: ' taken off for earlier overspending' };
}

/** Where this month is; undefined for any other month. */
export function monthDay(month: string, now: Date = new Date()) {
  if (month !== istMonth(now)) return undefined;
  const [y, m] = month.split('-').map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const day = Number(istToday(now).slice(8));
  // Today still counts, so there is always at least one day left.
  return { day, days, left: days - day + 1 };
}

/** All categories with a limit together; those without one are left out. */
export function budgetOverview(budgets: BudgetStatus[], month: string, now: Date = new Date()) {
  const limited = budgets.filter((b) => b.limit > 0);
  const available = sumAmounts(limited.map(availableOf));
  const spent = sumAmounts(limited.map((b) => b.spent));
  const left = toPaise(available - spent);
  const today = monthDay(month, now);
  return {
    count: limited.length,
    available,
    spent,
    left,
    pct: available > 0 ? (spent / available) * 100 : spent > 0 ? 100 : 0,
    today,
    /** Whole rupees a day until the month ends; undefined when nothing is left. */
    perDay: today && left > 0 ? Math.floor(left / today.left) : undefined,
  };
}
