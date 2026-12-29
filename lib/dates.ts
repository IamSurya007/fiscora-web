/**
 * Dates on screen are Indian (IST) calendar dates, whatever the browser's time
 * zone. IST is a fixed UTC+05:30. Calendar dates are plain "YYYY-MM-DD" text.
 */
const IST_MS = 330 * 60 * 1000;
const DAY_MS = 86_400_000;

const inIst = (value: string | Date) => new Date(new Date(value).getTime() + IST_MS);

/** "YYYY-MM-DD" for a moment in time, or for text that already is a calendar date. */
export function istDate(value: string | Date): string {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const d = inIst(value);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}

export const istToday = (now: Date = new Date()) => istDate(now);
export const istMonth = (now: Date = new Date()) => istToday(now).slice(0, 7);

/** Whole calendar days from today (IST); negative once the date has passed. */
export function daysUntil(value: string | Date, now: Date = new Date()): number {
  return Math.round((Date.parse(istDate(value)) - Date.parse(istToday(now))) / DAY_MS);
}

const text = (ymd: string, options: Intl.DateTimeFormatOptions) =>
  // Browsers write "Sept" beside three-letter names for all other months.
  new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-IN', { ...options, timeZone: 'UTC' }).replace(/\bSept\b/, 'Sep');

/** "28 Dec", with the year only when it is not the current one. */
export function shortDay(value: string | Date | null | undefined, now: Date = new Date()): string {
  const ymd = value ? istDate(value) : '';
  if (!ymd) return '';
  const thisYear = ymd.slice(0, 4) === istToday(now).slice(0, 4);
  return text(ymd, { day: 'numeric', month: 'short', ...(!thisYear && { year: 'numeric' }) });
}

/** "28 Dec 2026", for documents such as invoices. */
export const fullDay = (value: string | Date) => text(istDate(value), { day: 'numeric', month: 'short', year: 'numeric' });

/** "Mon, 28 Dec" above a day's transactions. */
export function dayHeader(value: string | Date, now: Date = new Date()): string {
  const ymd = istDate(value);
  return `${text(ymd, { weekday: 'short' })}, ${shortDay(ymd, now)}`;
}

/** "28 December", for text that is read aloud. */
export const spokenDay = (value: string | Date) => text(istDate(value), { day: 'numeric', month: 'long' });

/** "Overdue by 2 days", "Due today", "Due tomorrow", "Due 2 Jan". */
export function dueLabel(value: string | Date, now: Date = new Date()): string {
  const days = daysUntil(value, now);
  if (days < 0) return `Overdue by ${-days} day${days === -1 ? '' : 's'}`;
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return `Due ${shortDay(value, now)}`;
}

/** "28 Dec, 9:41 am" */
export function dayAndTime(value: string | Date | number): string {
  const date = new Date(value);
  const time = date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
  return `${shortDay(date)}, ${time}`;
}

/** Value for a datetime-local field, in IST. */
export const toDateTimeField = (value: string | Date = new Date()) => inIst(value).toISOString().slice(0, 16);

/** The moment a datetime-local field stands for, read as IST. */
export const fromDateTimeField = (value: string) => new Date(`${value.slice(0, 16)}:00+05:30`).toISOString();
