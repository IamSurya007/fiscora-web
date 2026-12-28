import { daysUntil, fullDay, istMonth } from './dates';

/**
 * Currency formatter for Indian Rupees (INR)
 */
const inr = (paise: 0 | 2) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: paise,
    maximumFractionDigits: paise,
  });
const wholeRupees = inr(0);
const withPaise = inr(2);

/**
 * "Hide amounts" privacy mode. The preference lives in localStorage under this
 * key and is exposed to components by HideAmountsProvider / useFormatINR()
 * (context/HideAmountsContext.tsx), so toggling it re-renders every amount.
 */
export const HIDE_AMOUNTS_KEY = 'fiscora.hideAmounts';
export const HIDDEN_AMOUNT = '₹ ••••';

/** Pure INR formatter. Components should use useFormatINR() so hiding works. */
export function formatINR(amount: number, options: { hidden?: boolean } = {}): string {
  if (options.hidden) return HIDDEN_AMOUNT;
  // Paise only when there are any, and then both digits: ₹500, ₹500.50
  // Rounding first also keeps -0.001 from showing as "-₹0".
  const paise = Math.round(amount * 100) || 0;
  return (paise % 100 === 0 ? wholeRupees : withPaise).format(paise / 100);
}

/** "28 Dec 2026", in IST. */
export const formatDate = (date: string | Date): string => fullDay(date);

/** "YYYY-MM" of the IST month. */
export const toMonthString = (date: Date = new Date()): string => istMonth(date);

/** IST calendar days until a date; negative means overdue. */
export const daysRemaining = (date: string | Date): number => daysUntil(date);

/**
 * Format a relative time string (e.g. "2 days ago", "just now")
 */
export function formatRelative(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDate(d);
}
