import { describe, expect, it } from 'vitest';
import { fyOf, previousFy } from '../tax';

describe('fyOf', () => {
  it('starts the financial year on 1 April IST', () => {
    // 31 Mar 2026 18:29 UTC = 23:59 IST, still FY 2025-26
    expect(fyOf(new Date('2026-03-31T18:29:00Z'))).toBe('2025-26');
    // 31 Mar 2026 18:30 UTC = 00:00 IST on 1 Apr, FY 2026-27
    expect(fyOf(new Date('2026-03-31T18:30:00Z'))).toBe('2026-27');
  });

  it('handles the century wrap', () => {
    expect(fyOf(new Date('2099-06-01T00:00:00Z'))).toBe('2099-00');
  });
});

describe('previousFy', () => {
  it('steps back one year', () => {
    expect(previousFy('2026-27')).toBe('2025-26');
    expect(previousFy('2000-01')).toBe('1999-00');
  });
});
