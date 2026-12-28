import type { Loan } from '@/types';
import { amountText, parseAmount, parseNumber, parseOptionalAmount, toPaise } from './amount';
import { fullDay, istDate, istToday } from './dates';
import { buildSchedule, computeEmi, emiDueDate } from './emi';

export interface LoanForm {
  type: 'TAKEN' | 'GIVEN';
  amount: string;
  name: string;
  isEmi: boolean;
  rate: string;
  months: string;
  emiStart: string;
  emi: string;
  emiDay: string;
  due: string;
  start: string;
  total: string;
  notes: string;
}

export type LoanErrors = Partial<Record<Exclude<keyof LoanForm, 'type' | 'isEmi' | 'due' | 'notes'>, string>>;

export const emptyLoan = (now: Date = new Date()): LoanForm => ({
  type: 'TAKEN', amount: '', name: '', isEmi: false, rate: '', months: '', emiStart: emiDueDate(istToday(now), 1), emi: '', emiDay: '',
  due: '', start: istToday(now), total: '', notes: '',
});

export const loanFormOf = (l: Loan): LoanForm => ({
  type: l.type,
  amount: amountText(l.principal),
  name: l.name,
  isEmi: !!l.isEmi,
  rate: l.interestRate ? String(l.interestRate) : '',
  months: l.tenureMonths ? String(l.tenureMonths) : '',
  emiStart: l.emiStartDate ? istDate(l.emiStartDate.slice(0, 10)) : '',
  emi: l.emiAmount ? amountText(l.emiAmount) : '',
  // Only a day that differs from the first EMI's is worth showing.
  emiDay: l.emiDayOfMonth && l.emiDayOfMonth !== Number((l.emiStartDate ?? '').slice(8, 10)) ? String(l.emiDayOfMonth) : '',
  due: l.repaymentDate ? istDate(l.repaymentDate) : '',
  start: l.createdAt ? istDate(l.createdAt) : '',
  total: !l.isEmi && l.total > l.principal ? amountText(l.total) : '',
  notes: l.notes ?? '',
});

/** What the EMIs come to, once there is enough to work it out. */
export function loanPlan(f: LoanForm) {
  if (!f.isEmi) return null;
  const principal = parseAmount(f.amount).value;
  const months = parseNumber(f.months);
  const rate = parseNumber(f.rate) ?? 0;
  if (!principal || !months || !Number.isInteger(months) || months < 1 || months > 600 || !(rate >= 0 && rate <= 100)) return null;
  const computed = computeEmi(principal, rate, months);
  const typed = f.emi.trim() ? parseAmount(f.emi).value : undefined;
  const firstInterest = toPaise((principal * rate) / 1200);
  if (typed !== undefined && months > 1 && firstInterest > 0 && typed <= firstInterest) return { computed, neverEnds: true as const, total: 0, interest: 0, last: '' };
  if (!f.emiStart) return null;
  const rows = buildSchedule({ principal, annualRatePercent: rate, tenureMonths: months, startDate: f.emiStart, dayOfMonth: parseNumber(f.emiDay), emiOverride: typed });
  const total = toPaise(rows.reduce((t, r) => t + r.emi, 0));
  return { computed, neverEnds: false as const, total, interest: toPaise(total - principal), last: rows.length ? fullDay(rows[rows.length - 1].dueDate) : '' };
}

export const NEVER_ENDS = 'This EMI does not cover the interest. The loan would never end.';

export function checkLoan(f: LoanForm): LoanErrors {
  const rate = parseNumber(f.rate);
  const months = parseNumber(f.months);
  const day = parseNumber(f.emiDay);
  const errors: LoanErrors = {
    amount: parseAmount(f.amount, { such: '50,000' }).error,
    name: f.name.trim() ? undefined : 'Enter a name',
    rate: rate !== undefined && !(rate >= 0 && rate <= 100) ? 'Enter a rate, such as 8.5' : undefined,
  };
  if (f.isEmi) {
    if (!months || !Number.isInteger(months) || months < 1 || months > 600) errors.months = 'Enter 1 to 600 months';
    if (!f.emiStart) errors.emiStart = 'Enter the date of the first EMI';
    if (f.emi.trim() && parseAmount(f.emi).error) errors.emi = 'Enter an amount, or leave it empty';
    else if (loanPlan(f)?.neverEnds) errors.emi = NEVER_ENDS;
    if (day !== undefined && !(Number.isInteger(day) && day >= 1 && day <= 31)) errors.emiDay = 'Enter a day from 1 to 31';
  } else if (f.total.trim()) {
    const total = parseAmount(f.total);
    if (total.error) errors.total = 'Enter an amount, or leave it empty';
    else if (total.value! < (parseAmount(f.amount).value ?? 0)) errors.total = 'Enter at least the amount of the loan, or leave it empty';
  }
  return errors;
}

/** Text of a calendar date as the moment that is midnight in India. */
const dayStart = (ymd: string) => new Date(`${ymd}T00:00:00+05:30`).toISOString();

export function loanPayload(f: LoanForm, now: Date = new Date()) {
  const principal = parseAmount(f.amount).value!;
  const plan = loanPlan(f);
  return {
    type: f.type,
    name: f.name.trim(),
    principal,
    // Kept for apps that read it: what the EMIs come to, or the agreed amount.
    total: f.isEmi ? plan!.total : (parseOptionalAmount(f.total).value ?? principal),
    interestRate: parseNumber(f.rate) ?? 0,
    isEmi: f.isEmi,
    notes: f.notes.trim(),
    ...(f.start && f.start !== istToday(now) && { createdAt: dayStart(f.start) }),
    ...(f.isEmi
      ? {
          tenureMonths: parseNumber(f.months),
          emiAmount: parseOptionalAmount(f.emi).value ?? null,
          emiStartDate: f.emiStart,
          emiDayOfMonth: parseNumber(f.emiDay) ?? Number(f.emiStart.slice(8, 10)),
        }
      : { ...(f.due && { repaymentDate: f.due }) }),
  };
}

/** Only what was changed. Repayments are never part of it. */
export function loanChanges(before: LoanForm, after: LoanForm): Record<string, unknown> {
  const changed = (keys: (keyof LoanForm)[]) => keys.some((k) => before[k] !== after[k]);
  const next = { ...loanPayload(after), repaymentDate: after.isEmi ? undefined : after.due || null } as Record<string, unknown>;
  const fields: [string, (keyof LoanForm)[]][] = [
    ['type', ['type']],
    ['name', ['name']],
    ['principal', ['amount']],
    ['total', ['amount', 'total', 'isEmi', 'rate', 'months', 'emi', 'emiStart', 'emiDay']],
    ['interestRate', ['rate']],
    ['isEmi', ['isEmi']],
    ['notes', ['notes']],
    ['tenureMonths', ['months', 'isEmi']],
    ['emiAmount', ['emi', 'isEmi']],
    ['emiStartDate', ['emiStart', 'isEmi']],
    ['emiDayOfMonth', ['emiStart', 'emiDay', 'isEmi']],
    ['repaymentDate', ['due']],
  ];
  const out = Object.fromEntries(fields.filter(([k, from]) => changed(from) && next[k] !== undefined).map(([k]) => [k, next[k]]));
  if (changed(['start']) && after.start) out.createdAt = dayStart(after.start);
  return out;
}
