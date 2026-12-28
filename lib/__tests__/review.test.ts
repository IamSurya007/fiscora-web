import { describe, expect, it } from 'vitest';
import { budgetSummary, compactINR, comparisonLabel, monthLabel, projectedSpend, shiftMonth } from '@/lib/review';

describe('review helpers', () => {
  it('moves between months across years', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(monthLabel('2026-12')).toBe('December 2026');
  });

  it('says what a month is compared with', () => {
    expect(comparisonLabel({ month: '2026-12', comparedWith: 'sameDays', daysElapsed: 23 })).toBe('1–23 Nov');
    expect(comparisonLabel({ month: '2026-12', comparedWith: 'sameDays', daysElapsed: 1 })).toBe('1 Nov');
    expect(comparisonLabel({ month: '2026-11', comparedWith: 'fullMonth', daysElapsed: 30 })).toBe('Oct');
  });

  it('projects only a month in progress with a week of data', () => {
    // Rent on day 1 and a phone on day 5 are not expected again: 8 usual days of 100.
    const daily = Array.from({ length: 30 }, (_, i) => ({ day: i + 1, spent: i === 0 ? 20000 : i === 4 ? 9000 : i < 10 ? 100 : 0 }));
    const r = { comparedWith: 'sameDays' as const, daysElapsed: 10, daysInMonth: 30, spent: 29800, daily };
    expect(projectedSpend(r)).toBe(31800);
    expect(projectedSpend({ ...r, daysElapsed: 3 })).toBeNull();
    expect(projectedSpend({ ...r, comparedWith: 'fullMonth' })).toBeNull();
  });

  it('puts the most used budgets first and counts rollover as available', () => {
    const { lines, over } = budgetSummary([
      { category: 'A', limit: 100, spent: 50 },
      { category: 'B', limit: 100, available: 200, spent: 150 },
      { category: 'C', limit: 100, spent: 130 },
      // No limit is no budget, so it cannot be over (CARDS C7).
      { category: 'D', limit: 0, spent: 10 },
    ]);
    expect(lines.map((l) => [l.category, l.pct])).toEqual([['C', 130], ['B', 75], ['A', 50]]);
    expect(over).toBe(1);
  });

  it('shortens axis amounts the Indian way', () => {
    expect([0, 800, 12000, 150000, 20000000, -2500].map(compactINR)).toEqual(['₹0', '₹800', '₹12k', '₹1.5L', '₹2Cr', '-₹2.5k']);
  });
});
