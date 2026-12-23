import { formatDate } from '@/lib/formatters';

const grouped = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

/** 12345650 -> "Rs 1,23,456.50". Works on whole paise, so nothing is rounded. */
export function formatRs(paise: number): string {
  const abs = Math.abs(paise);
  const rest = abs % 100;
  const rupees = grouped.format((abs - rest) / 100);
  return `${paise < 0 ? '-' : ''}Rs\u00A0${rupees}${rest ? `.${String(rest).padStart(2, '0')}` : ''}`;
}

/** The text to put back in an amount box when editing. */
export const paiseToInput = (paise: number) => formatRs(paise).slice(3);

const COMMAS = /^\d{1,3}(,\d{2,3})*,\d{3}$/;

/** Reads a typed amount without floating point. Null when it is not a plain amount with at most 2 decimals. */
export function parseRupees(input: string): number | null {
  const typed = input.trim().replace(/^(₹|rs\.?)\s*/i, '');
  const match = /^([\d,]*)(?:\.(\d{0,2}))?$/.exec(typed);
  if (!match) return null;
  const [, whole, decimals = ''] = match;
  if (!whole && !decimals) return null;
  if (whole.includes(',') && !COMMAS.test(whole)) return null;
  const paise = Number(whole.replaceAll(',', '')) * 100 + Number(decimals.padEnd(2, '0'));
  return Number.isSafeInteger(paise) ? paise : null;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** A calendar day in the user's own time zone, as YYYY-MM-DD. */
export const toDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => toDay(new Date());

function fromDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export const isDay = (value: string) =>
  /^(19|20|21)\d\d-\d\d-\d\d$/.test(value) && toDay(fromDay(value)) === value;

/** Shown in local time: new Date('2026-12-01') would be read as UTC and can show the day before. */
export const formatDay = (day: string) => formatDate(fromDay(day));

/** Digits for a tel: or wa.me link, or null if it does not look like a phone number. Ten digits means India. */
export function phoneDigits(input: string): string | null {
  if (!/^[+\d\s()-]+$/.test(input.trim())) return null;
  const digits = input.replace(/\D/g, '').replace(/^0+/, '');
  if (digits.length === 10) return `91${digits}`;
  return digits.length >= 11 && digits.length <= 15 ? digits : null;
}
