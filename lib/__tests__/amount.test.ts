import { describe, expect, it } from 'vitest';
import { caretAfterGrouping, groupAmount, parseAmount, parseOptionalAmount, sumAmounts } from '@/lib/amount';
import { formatINR, HIDDEN_AMOUNT } from '@/lib/formatters';
import { maskAmounts, mayHoldAmounts } from '@/lib/maskAmounts';

describe('amounts', () => {
  it('ALL-01 the seed amounts', () => {
    expect([0, 0.01, 0.5, 999, 1000, 99999, 100000, 1234567.5, 123456789.99, -500, -0].map((n) => formatINR(n))).toEqual([
      '₹0', '₹0.01', '₹0.50', '₹999', '₹1,000', '₹99,999', '₹1,00,000', '₹12,34,567.50', '₹12,34,56,789.99', '-₹500', '₹0',
    ]);
    expect(formatINR(-0.001)).toBe('₹0');
    expect(formatINR(5, { hidden: true })).toBe(HIDDEN_AMOUNT);
  });

  it('WEB-43 and FORM-04: saves to the paisa or refuses', () => {
    expect(parseAmount('1,23,456.50').value).toBe(123456.5);
    expect(parseAmount(' ₹ 99.05 ').value).toBe(99.05);
    for (const bad of ['', ' ', '0', '0.00', '-5', 'abc', '1e9', '1.005', '1.2.3', '12abc', '.', '-', 'NaN', 'Infinity', '9999999999999']) {
      const { value, error } = parseAmount(bad);
      expect([bad, value]).toEqual([bad, undefined]);
      expect(error).toBeTruthy();
    }
    expect(parseAmount('0', { allowZero: true }).value).toBe(0);
    expect(parseAmount('-5', { allowNegative: true }).value).toBe(-5);
    expect(parseOptionalAmount('  ')).toEqual({});
    expect(parseOptionalAmount('abc').error).toBeTruthy();
  });

  it('adds without losing paise', () => {
    expect(sumAmounts(Array(10).fill(0.1))).toBe(1);
    expect(sumAmounts([1e9, 0.01, 0.02])).toBe(1000000000.03);
    expect(sumAmounts([])).toBe(0);
  });

  it('groups while typing and keeps the caret beside the same digit', () => {
    expect(['1234567.5', '100', '1000', '0012', '-24500', '1,2345', 'abc', '.5', ''].map(groupAmount)).toEqual([
      '12,34,567.5', '100', '1,000', '12', '-24,500', '12,345', 'abc', '.5', '',
    ]);
    // A 9 typed after the 1 of 1,000.
    expect(caretAfterGrouping('19,000', 2, '19,000')).toBe(2);
    expect(caretAfterGrouping('1,0000', 6, '10,000')).toBe(6);
    expect(caretAfterGrouping('1,2000', 3, '12,000')).toBe(2);
  });
});

describe('hidden amounts in chat', () => {
  it('WEB-87 finds amounts however they are written', () => {
    for (const text of ['₹1,20,000.50', 'Rs. 500', 'INR 12', '5 lakh', '2.5 crores', '300 rupees']) {
      expect(mayHoldAmounts(`You spent ${text} there`)).toBe(true);
      expect(maskAmounts(`You spent ${text} there`)).toBe(`You spent ${HIDDEN_AMOUNT} there`);
    }
    expect(mayHoldAmounts('Try the 50/30/20 rule')).toBe(false);
    expect(mayHoldAmounts('No figures here')).toBe(false);
  });
});
