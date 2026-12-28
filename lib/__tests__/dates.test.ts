import { describe, expect, it } from 'vitest';
import { groupBills, type UpcomingBill } from '@/lib/bills';
import { dayHeader, daysUntil, dueLabel, fromDateTimeField, istDate, istMonth, shortDay, toDateTimeField } from '@/lib/dates';

const at = (text: string) => new Date(`${text}+05:30`);

describe('dates in India', () => {
  // WEB-60 and WEB-61: the same words at any hour, whatever the clock of the computer says.
  it.each(['2026-12-28T00:10:00', '2026-12-28T10:00:00', '2026-12-28T23:50:00'])('due labels at %s', (time) => {
    const now = at(time);
    expect(['2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2027-01-02'].map((d) => dueLabel(d, now))).toEqual([
      'Overdue by 2 days', 'Overdue by 1 day', 'Due today', 'Due tomorrow', 'Due 2 Jan 2027',
    ]);
  });

  it('counts a time by its day in India', () => {
    expect(daysUntil('2026-12-28T19:00:00.000Z', at('2026-12-28T10:00:00'))).toBe(1);
    expect(daysUntil('2026-12-28T18:00:00.000Z', at('2026-12-28T10:00:00'))).toBe(0);
  });

  it('WEB-62 and WEB-64: the month and day change at midnight in India', () => {
    expect(istMonth(at('2026-12-31T23:59:59'))).toBe('2026-12');
    expect(istMonth(at('2027-01-01T00:00:00'))).toBe('2027-01');
    expect(dayHeader('2026-12-31T18:15:00.000Z', at('2026-12-31T23:50:00'))).toBe('Thu, 31 Dec');
    expect(dayHeader('2026-12-31T18:45:00.000Z', at('2027-01-01T01:00:00'))).toBe('Fri, 1 Jan');
  });

  it('shows the year only when it is another one', () => {
    expect(shortDay('2026-01-02', at('2026-12-28T10:00:00'))).toBe('2 Jan');
    expect(shortDay('2027-01-02', at('2026-12-28T10:00:00'))).toBe('2 Jan 2027');
    expect(shortDay('nonsense')).toBe('');
    expect(shortDay(null)).toBe('');
  });

  it('a date field round-trips', () => {
    const iso = '2026-12-31T18:45:00.000Z';
    expect(toDateTimeField(iso)).toBe('2027-01-01T00:15');
    expect(fromDateTimeField(toDateTimeField(iso))).toBe(iso);
    expect(istDate('2026-12-31')).toBe('2026-12-31');
  });
});

describe('bills', () => {
  const bill = (dueDate: string, amount: number, over: Partial<UpcomingBill> = {}): UpcomingBill => ({ kind: 'recurring', name: 'x', dueDate, amount, ...over });

  it('groups by urgency and leaves money owed to the user out of the total', () => {
    const { total, groups } = groupBills(
      [bill('2027-01-05', 10), bill('2026-12-26', 0.1), bill('2027-01-04', 0.2), bill('2026-12-28', 5), bill('2026-12-20', 900, { direction: 'in', kind: 'loan' })],
      at('2026-12-28T10:00:00'),
    );
    expect(total).toBe(15.3);
    expect(groups.map((g) => [g.title, g.bills.map((b) => b.dueDate)])).toEqual([
      ['Overdue', ['2026-12-20', '2026-12-26']],
      ['This week', ['2026-12-28', '2027-01-04']],
      ['Later', ['2027-01-05']],
    ]);
  });
});
