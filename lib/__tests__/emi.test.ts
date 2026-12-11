import { describe, expect, it } from 'vitest';
import {
  buildSchedule,
  computeEmi,
  emiDueDate,
  nextDueRow,
  outstanding,
  scheduleForLoan,
  toDateOnly,
  totalPayable,
  totalRepaid,
  type EmiLoanLike,
} from '../emi';

describe('computeEmi', () => {
  it('matches the reducing-balance formula', () => {
    expect(computeEmi(100000, 12, 12)).toBe(8884.88);
  });

  it('splits principal evenly at 0% interest', () => {
    expect(computeEmi(12000, 0, 12)).toBe(1000);
  });

  it('returns 0 for missing principal or tenure', () => {
    expect(computeEmi(0, 12, 12)).toBe(0);
    expect(computeEmi(1000, 12, 0)).toBe(0);
    expect(computeEmi(-5, 12, 12)).toBe(0);
  });
});

describe('dates', () => {
  it('takes the calendar part of strings and UTC dates', () => {
    expect(toDateOnly('2026-03-15T23:30:00+05:30')).toBe('2026-03-15');
    expect(toDateOnly(new Date(Date.UTC(2026, 0, 5)))).toBe('2026-01-05');
  });

  it('clamps the due day to the end of short months', () => {
    expect(emiDueDate('2026-01-31', 1)).toBe('2026-02-28');
    expect(emiDueDate('2028-01-31', 1)).toBe('2028-02-29');
    expect(emiDueDate('2026-01-31', 2)).toBe('2026-03-31');
  });

  it('rolls over the year and honours an explicit day of month', () => {
    expect(emiDueDate('2026-11-10', 3)).toBe('2027-02-10');
    expect(emiDueDate('2026-11-10', 0, 5)).toBe('2026-11-05');
  });
});

describe('buildSchedule', () => {
  const base = { principal: 100000, annualRatePercent: 12, tenureMonths: 12, startDate: '2026-01-10' };

  it('amortises to exactly zero', () => {
    const rows = buildSchedule(base);
    expect(rows).toHaveLength(12);
    expect(rows[0]).toEqual({
      month: 1, dueDate: '2026-01-10', emi: 8884.88, interest: 1000, principal: 7884.88, balance: 92115.12,
    });
    expect(rows.at(-1)!.balance).toBe(0);
    const principalPaid = rows.reduce((s, r) => s + r.principal, 0);
    expect(Math.round(principalPaid * 100) / 100).toBe(100000);
  });

  it('closes early when the EMI override is larger', () => {
    const rows = buildSchedule({ ...base, annualRatePercent: 0, emiOverride: 25000 });
    expect(rows).toHaveLength(4);
    expect(rows.at(-1)).toMatchObject({ emi: 25000, balance: 0 });
  });

  it('puts any remainder in the last row when the override is smaller', () => {
    const rows = buildSchedule({ ...base, annualRatePercent: 0, tenureMonths: 3, emiOverride: 30000 });
    expect(rows.map((r) => r.emi)).toEqual([30000, 30000, 40000]);
  });

  it('returns [] for unusable input', () => {
    expect(buildSchedule({ ...base, principal: 0 })).toEqual([]);
    expect(buildSchedule({ ...base, tenureMonths: 0 })).toEqual([]);
  });
});

describe('loan helpers', () => {
  const loan: EmiLoanLike = {
    isEmi: true,
    principal: 12000,
    interestRate: 0,
    tenureMonths: 12,
    emiStartDate: '2026-01-01',
    repayments: [
      { id: 'a', date: '2026-01-01', amount: 1000 },
      { id: 'b', date: '2026-02-01', amount: 500.5 },
    ],
  };

  it('sums repayments', () => {
    expect(totalRepaid(loan.repayments)).toBe(1500.5);
    expect(totalRepaid(null)).toBe(0);
  });

  it('uses the schedule for EMI loans and total otherwise', () => {
    expect(totalPayable(loan)).toBe(12000);
    expect(totalPayable({ principal: 5000, total: 5500 })).toBe(5500);
    expect(totalPayable({ principal: 5000 })).toBe(5000);
    expect(scheduleForLoan({ principal: 5000, isEmi: false })).toEqual([]);
  });

  it('computes outstanding and the next unpaid instalment', () => {
    expect(outstanding(loan)).toBe(10499.5);
    expect(nextDueRow(loan)?.month).toBe(2);
    const paidOff = { ...loan, repayments: [{ id: 'x', date: '2026-01-01', amount: 12000 }] };
    expect(nextDueRow(paidOff)).toBeNull();
  });
});
