/** Shapes of the /tax API (fiscora-api src/tax). All figures are estimates. */

export type TaxRegime = '44ADA' | '44AD' | 'regular';
export type BusinessType = 'services' | 'goods';

export interface TaxProfile {
  regime: TaxRegime;
  businessType: BusinessType;
  setAsidePercent: number;
  gstRegistered: boolean;
  saved: boolean;
}

export interface TaxMeter {
  key: 'presumptive' | 'gst';
  label: string;
  value: number;
  limit: number;
  percent: number;
  level: 'ok' | 'warning' | 'exceeded';
  message: string | null;
}

export interface AdvanceTaxDate {
  date: string;
  cumulativePercent: number;
}

export interface PayerTds {
  payer: string;
  gross: number;
  tds: number;
  checkTds: boolean;
}

export interface TaxSummary {
  fy: string;
  regime: TaxRegime;
  receipts: {
    received: number;
    gross: number;
    cash: number;
    digital: number;
    cashShare: number;
    tds: number;
    count: number;
    byPayer: PayerTds[];
  };
  presumptiveIncome: number | null;
  meters: TaxMeter[];
  setAside: { percent: number; amount: number };
  advanceTax: {
    presumptiveRule: boolean;
    schedule: AdvanceTaxDate[];
    regularSchedule: AdvanceTaxDate[];
    presumptiveSchedule: AdvanceTaxDate[];
    next: AdvanceTaxDate | null;
    estimatedAnnualTax: number;
    estimatedDueByNext: number | null;
    applies: boolean;
  };
  tds: { total: number; rate: number; thresholdPerPayer: number; byPayer: PayerTds[] };
  profile: TaxProfile;
  disclaimer: string;
}

/** FY label ("2026-27") containing `date`, using the IST calendar. */
export function fyOf(date: Date = new Date()): string {
  const ist = new Date(date.getTime() + 330 * 60 * 1000);
  const start = ist.getUTCMonth() >= 3 ? ist.getUTCFullYear() : ist.getUTCFullYear() - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

export function previousFy(fy: string): string {
  const start = Number(fy.slice(0, 4)) - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}
