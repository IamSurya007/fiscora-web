import { describe, expect, it } from 'vitest';
import { ASSET_TYPES, LIABILITY_TYPES, shortDate } from '../networth';

describe('shortDate', () => {
  it('formats a calendar date without timezone drift', () => {
    expect(shortDate('2026-11-15')).toBe('15 Nov');
    expect(shortDate('2026-01-01')).toBe('1 Jan');
  });
});

describe('type lists', () => {
  it('covers every bucket exactly once', () => {
    const keys = [...ASSET_TYPES, ...LIABILITY_TYPES].map((t) => t.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.sort()).toEqual(
      ['bank', 'cash', 'creditCards', 'investments', 'loansGiven', 'loansTaken', 'other', 'wallet'],
    );
  });
});
