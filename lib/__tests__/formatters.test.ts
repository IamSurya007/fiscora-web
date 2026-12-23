import { afterEach, describe, expect, it, vi } from 'vitest';
import { daysRemaining, formatINR, formatRelative, HIDDEN_AMOUNT, toMonthString } from '../formatters';

afterEach(() => {
  vi.useRealTimers();
});

describe('formatINR', () => {
  it('uses Indian digit grouping and shows both paise digits when there are any', () => {
    expect(formatINR(1234567)).toBe('₹12,34,567');
    expect(formatINR(1234.5)).toBe('₹1,234.50');
    expect(formatINR(0.456)).toBe('₹0.46');
    expect(formatINR(-2500)).toBe('-₹2,500');
  });

  it('masks the amount when hidden', () => {
    expect(formatINR(1234, { hidden: true })).toBe(HIDDEN_AMOUNT);
    expect(formatINR(1234, { hidden: false })).toBe('₹1,234');
  });
});

describe('toMonthString', () => {
  it('pads the month', () => {
    expect(toMonthString(new Date(2026, 2, 9))).toBe('2026-03');
    expect(toMonthString(new Date(2026, 11, 31))).toBe('2026-12');
  });
});

describe('relative dates', () => {
  it('counts days remaining, negative when overdue', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-11T00:00:00Z'));
    expect(daysRemaining('2026-12-14T00:00:00Z')).toBe(3);
    expect(daysRemaining('2026-12-09T00:00:00Z')).toBe(-2);
  });

  it('describes recent times', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-11T12:00:00Z'));
    expect(formatRelative('2026-12-11T11:59:30Z')).toBe('just now');
    expect(formatRelative('2026-12-11T11:15:00Z')).toBe('45m ago');
    expect(formatRelative('2026-12-11T07:00:00Z')).toBe('5h ago');
    expect(formatRelative('2026-12-08T12:00:00Z')).toBe('3d ago');
  });
});
