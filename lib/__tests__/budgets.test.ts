import { describe, expect, it } from 'vitest';
import { budgetLine, budgetOverview, carryText, monthDay } from '@/lib/budgets';
import type { BudgetStatus } from '@/types';

const b = (limit: number, spent: number, over: Partial<BudgetStatus> = {}): BudgetStatus => ({ category: 'x', limit, spent, remaining: limit - spent, status: 'OK', ...over });
const at = (t: string) => new Date(`${t}+05:30`);

describe('budgets', () => {
  it('CARD-40 names each state', () => {
    const say = (limit: number, spent: number) => {
      const { word, amount } = budgetLine(b(limit, spent));
      return `${amount} ${word}`;
    };
    expect([say(1000, 799), say(1000, 800), say(1000, 1000), say(1000, 1000.01), say(0, 1800)]).toEqual([
      '201 left', '200 nearly used', '0 used up', '0.01 over', '1800 spent',
    ]);
  });

  it('CARD-41 leaves out categories with no limit (C6)', () => {
    const list = [b(15000, 12400), b(10000, 4320), b(8000, 9150), b(45000, 31500), b(0, 1800)];
    expect(budgetOverview(list, '2026-12', at('2026-12-28T10:00:00'))).toMatchObject({ count: 4, available: 78000, spent: 57370, left: 20630, perDay: 5157 });
  });

  it('CARD-42 counts days in IST and never divides by 0', () => {
    expect(monthDay('2026-12', at('2026-12-31T23:59:00'))).toEqual({ day: 31, days: 31, left: 1 });
    expect(monthDay('2026-12', at('2026-12-01T00:01:00'))).toEqual({ day: 1, days: 31, left: 31 });
    expect(monthDay('2026-12', at('2027-01-01T00:01:00'))).toBeUndefined();
    expect(monthDay('2028-02', at('2028-02-29T10:00:00'))).toEqual({ day: 29, days: 29, left: 1 });
    expect(budgetOverview([b(100, 40)], '2026-12', at('2026-12-31T23:59:00')).perDay).toBe(60);
    expect(budgetOverview([], '2026-12', at('2026-12-31T23:59:00'))).toMatchObject({ pct: 0, perDay: undefined });
  });

  it('CARD-44 a past month has no day count or daily amount', () => {
    expect(budgetOverview([b(100, 40)], '2026-11', at('2026-12-28T10:00:00'))).toMatchObject({ today: undefined, perDay: undefined, left: 60 });
  });

  it('CARD-45 uses the limit with what earlier months left', () => {
    const roll = (carry: number) => b(8000, 9000, { rollover: true, carry, available: 8000 + carry });
    expect(budgetLine(roll(3200))).toMatchObject({ state: 'near', amount: 2200 });
    expect(carryText(roll(3200))).toEqual({ before: 'Includes ', amount: 3200, after: ' left from earlier months' });
    expect(carryText(roll(-900))).toEqual({ before: '', amount: 900, after: ' taken off for earlier overspending' });
    expect(budgetLine(roll(-9500))).toMatchObject({ state: 'over', amount: 10500, pct: 100 });
    expect(carryText(b(1, 1))).toBeNull();
  });
});
