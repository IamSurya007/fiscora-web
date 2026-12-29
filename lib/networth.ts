export interface NetWorthLine {
  id: string;
  name: string;
  type: string;
  side: 'asset' | 'liability';
  value: number;
}

export interface NetWorthByType {
  bank: number;
  cash: number;
  wallet: number;
  other: number;
  investments: number;
  loansGiven: number;
  creditCards: number;
  loansTaken: number;
}

export interface NetWorthBreakdown {
  byType: NetWorthByType;
  accounts: NetWorthLine[];
  investments: NetWorthLine[];
  loans: NetWorthLine[];
}

export interface NetWorth {
  assets: number;
  liabilities: number;
  netWorth: number;
  breakdown: NetWorthBreakdown;
}

export interface NetWorthPoint {
  date: string; // 'YYYY-MM-DD', IST
  assets: number;
  liabilities: number;
  netWorth: number;
  live: boolean;
}

export const ASSET_TYPES: { key: keyof NetWorthByType; label: string }[] = [
  { key: 'bank', label: 'Bank accounts' },
  { key: 'cash', label: 'Cash' },
  { key: 'wallet', label: 'Wallets' },
  { key: 'other', label: 'Other accounts' },
  { key: 'investments', label: 'Investments' },
  { key: 'loansGiven', label: 'Loans given' },
];

export const LIABILITY_TYPES: { key: keyof NetWorthByType; label: string }[] = [
  { key: 'creditCards', label: 'Credit cards' },
  { key: 'loansTaken', label: 'Loans taken' },
];

/** '2026-11-15' -> '15 Nov' without timezone drift. */
export function shortDate(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).replace('Sept', 'Sep');
}
