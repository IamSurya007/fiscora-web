import { describe, expect, it } from 'vitest';
import { formatDay, formatRs, isDay, paiseToInput, parseRupees, phoneDigits } from '../format';

describe('formatRs', () => {
  it('groups digits the Indian way and shows paise only when there are any', () => {
    expect(formatRs(1234567_00)).toBe('Rs\u00A012,34,567');
    expect(formatRs(1500_05)).toBe('Rs\u00A01,500.05');
    expect(formatRs(-50)).toBe('-Rs\u00A00.50');
  });
});

describe('parseRupees', () => {
  it.each([
    ['1500', 1500_00], ['1,50,000', 150000_00], ['150,000', 150000_00], ['₹ 1,500.5', 1500_50], ['Rs 20', 20_00],
    ['Rs. 20', 20_00], ['0.29', 29], ['.5', 50], ['1.', 100], ['0', 0], [' 7 ', 7_00], ['19.99', 1999],
  ])('reads %s', (text, paise) => expect(parseRupees(text)).toBe(paise));

  it.each(['', '.', 'abc', '-5', '1.234', '1,5', '1e5', '12 000', ',', '1,50,00', '99999999999999999999'])(
    'refuses "%s"', (text) => expect(parseRupees(text)).toBeNull());

  it('reads back what the edit box shows', () => {
    for (const paise of [1, 99, 100, 123456_78, 1_000_000_000_00]) expect(parseRupees(paiseToInput(paise))).toBe(paise);
  });
});

describe('days', () => {
  it('knows real dates', () => {
    expect(isDay('2028-02-29')).toBe(true);
    expect(isDay('2026-02-29')).toBe(false);
    expect(isDay('2026-1-1')).toBe(false);
  });
  it('shows the same day it was given', () => expect(formatDay('2026-12-01')).toMatch(/^01 Dec 2026$/));
});

describe('phoneDigits', () => {
  it('adds the India code to ten digits', () => {
    expect(phoneDigits('98765 43210')).toBe('919876543210');
    expect(phoneDigits('09876543210')).toBe('919876543210');
    expect(phoneDigits('+91 98765-43210')).toBe('919876543210');
    expect(phoneDigits('+971 50 123 4567')).toBe('971501234567');
  });
  it('refuses anything else', () => {
    expect(phoneDigits('12345')).toBeNull();
    expect(phoneDigits('call 9876543210')).toBeNull();
  });
});
