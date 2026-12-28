// Customer credit ledger (udhaar) + invoices. Server is the source of truth;
// the totals helper here only powers the live preview in the invoice form
// and mirrors fiscora-api/src/business-ledger/ledger.ts.

import { istToday } from './dates';

export type EntryDirection = 'gave' | 'got';
export type InvoiceStatus = 'draft' | 'sent' | 'paid';

export interface Party {
  id: string;
  name: string;
  phone: string | null;
  gstin: string | null;
  createdAt: string;
  balance: number;
}

export interface LedgerEntry {
  id: string;
  partyId: string;
  date: string;
  amount: number;
  direction: EntryDirection;
  note: string | null;
  invoiceId: string | null;
}

export interface InvoiceItem {
  description: string;
  hsnSac?: string;
  qty: number;
  rate: number;
  gstRate?: number;
}

export interface InvoiceLine extends InvoiceItem {
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
}

export interface InvoiceTotals {
  lines: InvoiceLine[];
  subtotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  taxTotal: number;
  total: number;
  gstApplicable: boolean;
  interState: boolean;
  title: 'Tax Invoice' | 'Invoice';
}

export interface BusinessProfile {
  businessName: string | null;
  gstin: string | null;
  address: string | null;
  phone: string | null;
}

export interface InvoiceSummary {
  id: string;
  partyId: string;
  partyName: string | null;
  number: string;
  date: string;
  dueDate: string | null;
  status: InvoiceStatus;
  total: number;
}

export interface InvoiceDetail extends Omit<InvoiceSummary, 'partyName'> {
  items: InvoiceItem[];
  sellerGstin: string | null;
  placeOfSupply: string | null;
  notes: string | null;
  party: Omit<Party, 'balance'> | null;
  seller: BusinessProfile | null;
  totals: InvoiceTotals;
}

export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const GST_RATES = [0, 5, 12, 18, 28];

/** GST state codes (first two digits of a GSTIN). */
export const STATE_CODES: Record<string, string> = {
  '01': 'Jammu & Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab', '04': 'Chandigarh',
  '05': 'Uttarakhand', '06': 'Haryana', '07': 'Delhi', '08': 'Rajasthan', '09': 'Uttar Pradesh',
  '10': 'Bihar', '11': 'Sikkim', '12': 'Arunachal Pradesh', '13': 'Nagaland', '14': 'Manipur',
  '15': 'Mizoram', '16': 'Tripura', '17': 'Meghalaya', '18': 'Assam', '19': 'West Bengal',
  '20': 'Jharkhand', '21': 'Odisha', '22': 'Chhattisgarh', '23': 'Madhya Pradesh', '24': 'Gujarat',
  '26': 'Dadra & Nagar Haveli and Daman & Diu', '27': 'Maharashtra', '29': 'Karnataka', '30': 'Goa',
  '31': 'Lakshadweep', '32': 'Kerala', '33': 'Tamil Nadu', '34': 'Puducherry',
  '35': 'Andaman & Nicobar Islands', '36': 'Telangana', '37': 'Andhra Pradesh', '38': 'Ladakh',
};

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function computeInvoiceTotals(
  items: InvoiceItem[],
  sellerGstin?: string | null,
  buyerGstin?: string | null,
  placeOfSupply?: string | null,
): InvoiceTotals {
  const gstApplicable = !!sellerGstin && GSTIN_REGEX.test(sellerGstin);
  const seller = sellerGstin?.slice(0, 2);
  const buyer = placeOfSupply || (buyerGstin ? buyerGstin.slice(0, 2) : seller);
  const interState = gstApplicable && seller !== buyer;
  const lines = items.map((item) => {
    const taxable = round2((item.qty || 0) * (item.rate || 0));
    const rate = gstApplicable ? item.gstRate ?? 0 : 0;
    const igst = rate > 0 && interState ? round2((taxable * rate) / 100) : 0;
    const cgst = rate > 0 && !interState ? round2((taxable * rate) / 200) : 0;
    return { ...item, taxable, cgst, sgst: cgst, igst, total: round2(taxable + 2 * cgst + igst) };
  });
  const sum = (f: (l: InvoiceLine) => number) => round2(lines.reduce((a, l) => a + f(l), 0));
  const subtotal = sum((l) => l.taxable);
  const cgst = sum((l) => l.cgst);
  const igst = sum((l) => l.igst);
  const taxTotal = round2(2 * cgst + igst);
  return {
    lines, subtotal, cgst, sgst: cgst, igst, taxTotal,
    total: round2(subtotal + taxTotal),
    gstApplicable, interState,
    title: gstApplicable ? 'Tax Invoice' : 'Invoice',
  };
}

/** Today's date in India. */
export const todayIso = (): string => istToday();

/** Ten digits of an Indian mobile number however it was typed, or null when it is not one. */
export function mobileNumber(text: string): string | null {
  const digits = text.replace(/[\s()+.-]/g, '').replace(/^(?:91|0)(?=\d{10}$)/, '');
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

export const customerContact = (p: Pick<Party, 'phone' | 'gstin'>) =>
  [p.phone ? `+91 ${p.phone}` : 'No phone', p.gstin && `GSTIN ${p.gstin}`].filter(Boolean).join(', ');

export const balanceWord = (balance: number) => (balance > 0 ? 'You will get' : balance < 0 ? 'Advance received' : 'Settled');

/** Extracts a readable message from an axios error. */
export function apiError(err: unknown, fallback: string): string {
  const msg = (err as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  if (Array.isArray(msg)) return msg[0] ?? fallback;
  return msg || fallback;
}
