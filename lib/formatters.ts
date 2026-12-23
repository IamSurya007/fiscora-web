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
  return (Math.round(amount * 100) % 100 === 0 ? wholeRupees : withPaise).format(amount);
}

/**
 * Format a date string or Date object to a readable local date
 */
export function formatDate(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Format a date to YYYY-MM for month pickers
 */
export function toMonthString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

/**
 * Returns number of days remaining until a future date.
 * Negative means overdue.
 */
export function daysRemaining(date: string | Date): number {
  const target = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();
  const diff = target.getTime() - now.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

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
