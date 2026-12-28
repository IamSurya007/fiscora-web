// Month review: the shape of GET /insights/month-review and small helpers.

export interface CategoryChange {
  categoryId: string;
  name: string;
  spent: number;
  prevSpent: number;
  change: number;
  changePct: number | null;
  share: number;
}

export interface MonthReview {
  month: string;
  income: number;
  spent: number;
  net: number;
  savingsRate: number | null;
  previous: { income: number; spent: number };
  comparedWith: 'sameDays' | 'fullMonth';
  spentChangePct: number | null;
  incomeChangePct: number | null;
  daysInMonth: number;
  daysElapsed: number;
  dailyAverage: number;
  noSpendDays: number;
  daily: { day: number; spent: number }[];
  trend: { month: string; spent: number; income: number }[];
  topCategories: CategoryChange[];
  biggestUp: CategoryChange | null;
  biggestDown: CategoryChange | null;
  biggest: { id: string; date: string; amount: number; merchant: string; category: string }[];
  transactionCount: number;
}

export interface BudgetLine {
  category: string;
  categoryId?: string;
  limit: number;
  available?: number;
  spent: number;
}

const parts = (month: string) => month.split('-').map(Number) as [number, number];

/** "2026-01" and -1 -> "2025-12" */
export function shiftMonth(month: string, by: number): string {
  const [y, m] = parts(month);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function monthLabel(month: string, style: 'long' | 'short' = 'long'): string {
  const [y, m] = parts(month);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-IN', {
    month: style,
    ...(style === 'long' && { year: 'numeric' }),
    timeZone: 'UTC',
  });
}

/** What the changes on the page are measured against. */
export function comparisonLabel(r: Pick<MonthReview, 'month' | 'comparedWith' | 'daysElapsed'>): string {
  const last = monthLabel(shiftMonth(r.month, -1), 'short');
  if (r.comparedWith === 'fullMonth') return last;
  return r.daysElapsed === 1 ? `1 ${last}` : `1–${r.daysElapsed} ${last}`;
}

/**
 * Likely spend by the end of a month in progress: what is spent already plus a
 * typical day for each day left. The two biggest days are left out of "typical",
 * so rent or a one-off purchase isn't assumed to happen again. Null when there
 * is too little to go on.
 */
export function projectedSpend(r: Pick<MonthReview, 'comparedWith' | 'daysElapsed' | 'daysInMonth' | 'spent' | 'daily'>): number | null {
  if (r.comparedWith !== 'sameDays' || r.daysElapsed < 7 || r.spent <= 0) return null;
  const usual = r.daily.slice(0, r.daysElapsed).map((d) => d.spent).sort((a, b) => a - b).slice(0, -2);
  const typicalDay = usual.reduce((t, s) => t + s, 0) / usual.length;
  return Math.round(r.spent + typicalDay * (r.daysInMonth - r.daysElapsed));
}

export function budgetSummary(budgets: BudgetLine[]) {
  const lines = budgets
    // A limit of 0 means there is no budget to be over.
    .filter((b) => b.limit > 0)
    .map((b) => {
      const available = b.available ?? b.limit;
      return { ...b, available, pct: available > 0 ? Math.round((b.spent / available) * 100) : b.spent > 0 ? 100 : 0 };
    })
    .sort((a, b) => b.pct - a.pct);
  return { lines, over: lines.filter((b) => b.spent > b.available).length };
}

/** Axis labels: ₹800, ₹12k, ₹1.5L, ₹2Cr */
export function compactINR(v: number): string {
  const abs = Math.abs(v);
  const short = (n: number) => String(Math.round(n * 10) / 10);
  const text = abs >= 1e7 ? `${short(abs / 1e7)}Cr` : abs >= 1e5 ? `${short(abs / 1e5)}L` : abs >= 1e3 ? `${short(abs / 1e3)}k` : `${Math.round(abs)}`;
  return `${v < 0 ? '-' : ''}₹${text}`;
}
