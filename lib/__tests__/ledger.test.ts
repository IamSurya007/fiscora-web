import { describe, expect, it } from 'vitest';
import { apiError, computeInvoiceTotals, GSTIN_REGEX, round2 } from '../ledger';

const KA_GSTIN = '29ABCDE1234F1Z5';
const MH_GSTIN = '27ABCDE1234F1Z5';

describe('round2', () => {
  it('rounds half up to paise', () => {
    expect(round2(1.005)).toBe(1.01);
    expect(round2(2.344)).toBe(2.34);
  });
});

describe('GSTIN_REGEX', () => {
  it('accepts a well-formed GSTIN and rejects junk', () => {
    expect(GSTIN_REGEX.test(KA_GSTIN)).toBe(true);
    expect(GSTIN_REGEX.test('29ABCDE1234F1X5')).toBe(false);
    expect(GSTIN_REGEX.test('not-a-gstin')).toBe(false);
  });
});

describe('computeInvoiceTotals', () => {
  const items = [
    { description: 'Design', qty: 2, rate: 1000, gstRate: 18 },
    { description: 'Hosting', qty: 1, rate: 500, gstRate: 5 },
  ];

  it('charges no GST without a valid seller GSTIN', () => {
    const t = computeInvoiceTotals(items, null);
    expect(t).toMatchObject({ subtotal: 2500, taxTotal: 0, total: 2500, gstApplicable: false, title: 'Invoice' });
    expect(computeInvoiceTotals(items, 'bogus').gstApplicable).toBe(false);
  });

  it('splits CGST/SGST for an intra-state sale', () => {
    const t = computeInvoiceTotals(items, KA_GSTIN, KA_GSTIN);
    expect(t.interState).toBe(false);
    expect(t.lines[0]).toMatchObject({ taxable: 2000, cgst: 180, sgst: 180, igst: 0, total: 2360 });
    expect(t).toMatchObject({ subtotal: 2500, cgst: 192.5, sgst: 192.5, igst: 0, taxTotal: 385, total: 2885 });
    expect(t.title).toBe('Tax Invoice');
  });

  it('charges IGST for an inter-state sale', () => {
    const t = computeInvoiceTotals(items, KA_GSTIN, MH_GSTIN);
    expect(t.interState).toBe(true);
    expect(t).toMatchObject({ cgst: 0, igst: 385, taxTotal: 385, total: 2885 });
  });

  it('lets place of supply override the buyer state', () => {
    expect(computeInvoiceTotals(items, KA_GSTIN, MH_GSTIN, '29').interState).toBe(false);
    expect(computeInvoiceTotals(items, KA_GSTIN, null, '27').interState).toBe(true);
  });

  it('treats a buyer without a GSTIN as in-state', () => {
    expect(computeInvoiceTotals(items, KA_GSTIN, null).interState).toBe(false);
  });
});

describe('apiError', () => {
  it('reads string and array messages, else falls back', () => {
    expect(apiError({ response: { data: { message: 'Nope' } } }, 'x')).toBe('Nope');
    expect(apiError({ response: { data: { message: ['First', 'Second'] } } }, 'x')).toBe('First');
    expect(apiError(new Error('boom'), 'fallback')).toBe('fallback');
  });
});
