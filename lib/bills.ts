import { sumAmounts } from './amount';
import { daysUntil } from './dates';

export interface UpcomingBill {
  kind: 'recurring' | 'card' | 'loan';
  name: string;
  amount: number;
  /** YYYY-MM-DD */
  dueDate: string;
  cadence?: string;
  /** Loans only: 'in' when someone owes the user. */
  direction?: 'in' | 'out';
}

/** Bills by urgency, soonest first. Money owed to the user is listed but not part of the total. */
export function groupBills(bills: UpcomingBill[], now: Date = new Date()) {
  const sorted = [...bills].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const within = (from: number, to: number) =>
    sorted.filter((b) => {
      const days = daysUntil(b.dueDate, now);
      return days >= from && days <= to;
    });
  return {
    total: sumAmounts(bills.filter((b) => b.direction !== 'in').map((b) => b.amount)),
    groups: [
      { title: 'Overdue', bills: within(-Infinity, -1) },
      { title: 'This week', bills: within(0, 7) },
      { title: 'Later', bills: within(8, Infinity) },
    ].filter((g) => g.bills.length > 0),
  };
}
