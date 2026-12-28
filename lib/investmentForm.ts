import type { Investment } from '@/types';
import { amountText, parseAmount, parseNumber, parseOptionalAmount, toPaise } from './amount';
import { istDate, istToday } from './dates';
import { addMonths, isFund, isMonthly, maturityValue, rateBehind } from './investments';

export interface InvestmentForm {
  type: string;
  /** Paid every month, or once. Decides the fields, whatever the type. */
  monthly: boolean;
  amount: string;
  name: string;
  months: string;
  rate: string;
  start: string;
  maturity: string;
  value: string;
  institution: string;
  /** Blank follows the start date and months. */
  end: string;
}

export type InvestmentErrors = Partial<Record<'amount' | 'name' | 'months' | 'rate' | 'start' | 'maturity' | 'value' | 'end', string>>;

export const RD_RATE = 7;
export const paidMonthly = (type: string) => type === 'RD' || type === 'SIP';
export const hasCurrentValue = (type: string) => type !== 'RD' && type !== 'FD';

export const emptyInvestment = (now: Date = new Date()): InvestmentForm => ({
  type: 'RD', monthly: true, amount: '', name: '', months: '', rate: '', start: istToday(now), maturity: '', value: '', institution: '', end: '',
});

export function investmentFormOf(inv: Investment): InvestmentForm {
  const monthly = isMonthly(inv);
  const months = inv.durationMonths ?? 0;
  const start = inv.startDate ? istDate(inv.startDate) : '';
  const end = inv.maturityDate ? istDate(inv.maturityDate) : '';
  const rate = inv.interestRate || (monthly ? rateBehind(inv.type, inv.monthlyAmount!, months, inv.maturityAmount ?? 0) : undefined);
  return {
    type: inv.type,
    monthly,
    amount: amountText(monthly ? inv.monthlyAmount : inv.principal),
    name: inv.name ?? '',
    months: months ? String(months) : '',
    rate: rate ? String(rate) : '',
    start,
    maturity: !(monthly && isFund(inv.type)) && inv.maturityAmount && (monthly || inv.maturityAmount !== inv.principal) ? amountText(inv.maturityAmount) : '',
    value: amountText(inv.currentValue),
    institution: inv.institution ?? '',
    end: end && start && end !== addMonths(start, months) ? end : '',
  };
}

export function checkInvestment(f: InvestmentForm): InvestmentErrors {
  const months = parseNumber(f.months);
  const rate = parseNumber(f.rate);
  const orEmpty = (text: string, allowZero?: boolean) => (parseOptionalAmount(text, { allowZero }).error ? 'Enter an amount, or leave it empty' : undefined);
  return {
    amount: parseAmount(f.amount, { such: '5,000' }).error,
    name: f.name.trim() ? undefined : 'Enter a name',
    months: months && Number.isInteger(months) && months >= 1 && months <= 600 ? undefined : 'Enter 1 to 600 months',
    rate: rate === undefined || (rate >= 0 && rate <= 100) ? undefined : 'Enter a rate, such as 7.5',
    start: f.start ? undefined : 'Enter the start date',
    maturity: orEmpty(f.maturity),
    value: hasCurrentValue(f.type) ? orEmpty(f.value, true) : undefined,
    end: f.end && f.start && f.end <= f.start ? 'Enter a date after the start date' : undefined,
  };
}

/** What an RD comes to with the rate given, or 7% when it is left empty. */
export function rdMaturity(f: InvestmentForm): number | undefined {
  const amount = parseAmount(f.amount).value;
  const months = parseNumber(f.months);
  return amount && months ? maturityValue('RD', amount, months, parseNumber(f.rate) ?? RD_RATE) || undefined : undefined;
}

export function investmentPayload(f: InvestmentForm) {
  const amount = parseAmount(f.amount).value!;
  const months = parseNumber(f.months)!;
  const rate = parseNumber(f.rate);
  const principal = f.monthly ? toPaise(amount * months) : amount;
  const typed = parseOptionalAmount(f.maturity).value;
  const maturity =
    !f.monthly ? (typed ?? principal)
    // No rate, no estimate: an amount that nobody worked out is never stored.
    : isFund(f.type) ? (rate ? maturityValue(f.type, amount, months, rate) : principal)
    : (typed ?? (f.type === 'RD' ? rdMaturity(f)! : principal));
  return {
    type: f.type,
    name: f.name.trim(),
    monthlyAmount: f.monthly ? amount : 0,
    principal,
    durationMonths: months,
    interestRate: rate ?? 0,
    startDate: f.start,
    maturityDate: f.end || addMonths(f.start, months),
    maturityAmount: maturity,
    institution: f.institution.trim(),
    currentValue: hasCurrentValue(f.type) ? (parseOptionalAmount(f.value).value ?? null) : null,
  };
}

/** Only what was changed. Clearing the current value sends null, so that it is really gone. */
export function investmentChanges(before: InvestmentForm, after: InvestmentForm): Record<string, unknown> {
  const next = investmentPayload(after);
  const fields: [keyof typeof next, (keyof InvestmentForm)[]][] = [
    ['type', ['type']],
    ['name', ['name']],
    ['monthlyAmount', ['monthly', 'amount']],
    ['principal', ['monthly', 'amount', 'months']],
    ['durationMonths', ['months']],
    ['interestRate', ['rate']],
    ['startDate', ['start']],
    ['maturityDate', ['start', 'months', 'end']],
    ['maturityAmount', ['type', 'monthly', 'amount', 'months', 'rate', 'maturity']],
    ['institution', ['institution']],
    ['currentValue', ['value', 'type']],
  ];
  const changed = fields.filter(([, keys]) => keys.some((k) => before[k] !== after[k])).map(([k]) => k);
  // The server works the maturity amount out by itself unless it is told.
  if (changed.some((k) => k === 'monthlyAmount' || k === 'durationMonths' || k === 'interestRate') && !changed.includes('maturityAmount')) changed.push('maturityAmount');
  return Object.fromEntries(changed.map((k) => [k, next[k]]));
}
