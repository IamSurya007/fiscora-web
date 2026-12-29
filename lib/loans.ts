import type { Loan } from '@/types';
import { daysUntil, istDate, istToday, shortDay } from './dates';
import { nextDueRow, outstanding, scheduleForLoan, totalPayable, totalRepaid, type EmiScheduleRow } from './emi';
import { sumAmounts, toPaise } from './amount';

/** Closed: marked paid, or nothing is left of it. */
export const isPaid = (loan: Loan, now: Date = new Date()) => loan.status === 'PAID' || outstanding(loan, now) <= 0;

/** Instalments not fully covered by the repayments, with what is still missing on each. */
function unpaid(loan: Loan): { row: EmiScheduleRow; left: number }[] {
  let paid = totalRepaid(loan.repayments);
  const rows: { row: EmiScheduleRow; left: number }[] = [];
  for (const row of scheduleForLoan(loan)) {
    const left = toPaise(row.emi - paid);
    paid = Math.max(0, toPaise(paid - row.emi));
    if (left > 0.005) rows.push({ row, left });
  }
  return rows;
}

const addDays = (ymd: string, days: number) => istDate(new Date(Date.parse(`${ymd}T00:00:00Z`) + days * 86_400_000));

/** What is due and what is late, for a loan that is still open. */
export function loanDue(loan: Loan, now: Date = new Date()) {
  const today = istToday(now);
  const rows = unpaid(loan);
  const late = rows.filter((r) => r.row.dueDate < today);
  const next = rows[0];
  const date = next?.row.dueDate ?? (!loan.isEmi && loan.repaymentDate ? istDate(loan.repaymentDate) : null);
  const days = date === null ? null : daysUntil(date, now);
  return {
    /** Next date money is due, "YYYY-MM-DD". */
    date,
    days,
    /** The full instalment that is next. */
    emi: next?.row,
    late: late.length,
    lateAmount: sumAmounts(late.map((r) => r.left)),
    /** The button to record a payment shows from a week before. */
    soon: days !== null && days <= 7,
    /** What to suggest: the next instalment less what is already paid of it, else all that is left. */
    suggested: next?.left ?? outstanding(loan, now),
  };
}

/** The line under a loan's name when it has a next step, e.g. "3 EMIs due since 5 Oct". */
export function dueText(loan: Loan, now: Date = new Date()): { text: string; late: boolean } {
  const due = loanDue(loan, now);
  if (due.date === null || due.days === null) return { text: 'No due date', late: false };
  if (due.late >= 2) return { text: `${due.late} EMIs due since ${shortDay(due.date, now)}`, late: true };
  if (due.days < 0) return { text: `Overdue by ${-due.days} day${due.days === -1 ? '' : 's'}`, late: true };
  return { text: due.days === 0 ? 'Due today' : `Due ${shortDay(due.date, now)}`, late: false };
}

const percent = (rate: number) => `${Number(rate.toFixed(2))}%`;

/** "20 of 60 EMIs paid", "12% a year" or "No interest". */
export function loanCaption(loan: Loan): string {
  const total = scheduleForLoan(loan).length;
  if (total > 0) {
    const next = nextDueRow(loan);
    return `${next ? next.month - 1 : total} of ${total} EMIs paid`;
  }
  return loan.interestRate ? `${percent(loan.interestRate)} a year` : 'No interest';
}

export const rateText = (loan: Loan) => (loan.interestRate ? `${percent(loan.interestRate)} a year` : 'No interest');

/** Soonest first, no date last. */
function byDue(now: Date) {
  return (a: Loan, b: Loan) => (loanDue(a, now).date ?? '9999').localeCompare(loanDue(b, now).date ?? '9999');
}

export function loanGroups(loans: Loan[], now: Date = new Date()) {
  const open = loans.filter((l) => !isPaid(l, now)).sort(byDue(now));
  return {
    borrowed: open.filter((l) => l.type === 'TAKEN'),
    lent: open.filter((l) => l.type === 'GIVEN'),
    paid: loans.filter((l) => isPaid(l, now)),
  };
}

export function loanSummary(loans: Loan[], now: Date = new Date()) {
  const until = addDays(istToday(now), 30);
  const { borrowed, lent } = loanGroups(loans, now);
  const dueBy = (loan: Loan) => {
    if (scheduleForLoan(loan).length) return sumAmounts(unpaid(loan).filter((r) => r.row.dueDate <= until).map((r) => r.left));
    const { date } = loanDue(loan, now);
    return date !== null && date <= until ? outstanding(loan, now) : 0;
  };
  return {
    /** The phone's words: the total has interest in it that is not due yet. */
    owedLabel: borrowed.some((l) => (l.interestRate ?? 0) > 0 || (!l.isEmi && l.total > l.principal)) ? 'You owe, with interest' : 'You owe',
    owed: sumAmounts(borrowed.map((l) => outstanding(l, now))),
    toReceive: sumAmounts(lent.map((l) => outstanding(l, now))),
    due: sumAmounts(borrowed.map(dueBy)),
    until,
  };
}

export { outstanding, totalPayable, totalRepaid, scheduleForLoan };
