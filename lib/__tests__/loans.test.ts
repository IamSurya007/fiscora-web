import { describe, expect, it } from 'vitest';
import { computeEmi, buildSchedule, outstanding, scheduleForLoan, totalPayable, totalRepaid } from '@/lib/emi';
import { dueText, loanCaption, loanDue, loanGroups, loanSummary } from '@/lib/loans';
import type { Loan } from '@/types';

const now = new Date('2026-12-28T10:00:00+05:30');
const pay = (amount: number, id = 'r') => ({ id, date: '2026-12-01', amount });
const loan = (over: Partial<Loan> = {}): Loan => ({ id: 'l', type: 'TAKEN', name: 'x', principal: 10000, total: 10000, status: 'ACTIVE', ...over });

const car = loan({
  name: 'HDFC car loan', principal: 700000, total: 861688.11, interestRate: 8.5, isEmi: true, tenureMonths: 60, emiAmount: 14362,
  emiStartDate: '2025-04-26', emiDayOfMonth: 26, repayments: Array.from({ length: 20 }, (_, i) => pay(14362, `r${i}`)),
});
const personal = loan({
  name: 'Personal loan', principal: 200000, total: 230472, interestRate: 14, isEmi: true, tenureMonths: 24, emiAmount: 9603, emiStartDate: '2026-10-05', repayments: [],
});

describe('loans', () => {
  it('the total says when it has interest in it, in the words of the phone app', () => {
    const label = (...l: Loan[]) => loanSummary(l, now).owedLabel;
    expect(label()).toBe('You owe');
    expect(label(loan())).toBe('You owe');
    expect(label(loan(), car)).toBe('You owe, with interest');
    expect(label(loan({ total: 11000 }))).toBe('You owe, with interest');
    expect(label(loan({ interestRate: 12 }))).toBe('You owe, with interest');
    // An EMI loan without a rate has nothing added, whatever `total` says.
    expect(label(loan({ isEmi: true, total: 11000, tenureMonths: 10, emiStartDate: '2027-01-05' }))).toBe('You owe');
    expect(label(loan({ interestRate: 12, status: 'PAID' }), loan({ interestRate: 12, type: 'GIVEN' }))).toBe('You owe');
  });

  it('CARD-20 a car loan with one instalment late', () => {
    expect(outstanding(car, now)).toBe(574448.11);
    expect([totalRepaid(car.repayments), totalPayable(car, now)]).toEqual([287240, 861688.11]);
    expect(loanCaption(car)).toBe('20 of 60 EMIs paid');
    expect(dueText(car, now)).toEqual({ text: 'Overdue by 2 days', late: true });
    expect(scheduleForLoan(car).at(-1)?.dueDate).toBe('2030-03-26');
    expect(loanDue(car, now)).toMatchObject({ late: 1, suggested: 14362, soon: true });
  });

  it('CARD-21 three instalments late and none paid', () => {
    expect(dueText(personal, now)).toEqual({ text: '3 EMIs due since 5 Oct', late: true });
    expect(loanDue(personal, now)).toMatchObject({ late: 3, lateAmount: 28809, suggested: 9603 });
    expect(totalRepaid(personal.repayments)).toBe(0);
  });

  it('CARD-22 offers the button up to 7 days before', () => {
    const on = (repaymentDate?: string) => loanDue(loan({ repaymentDate }), now);
    expect(['2026-12-28', '2027-01-04', '2027-01-05'].map((d) => on(d).soon)).toEqual([true, true, false]);
    expect(dueText(loan({ repaymentDate: '2026-12-28' }), now).text).toBe('Due today');
    expect(dueText(loan({ repaymentDate: '2027-01-02' }), now).text).toBe('Due 2 Jan 2027');
    expect(dueText(loan(), now)).toEqual({ text: 'No due date', late: false });
    expect(on().soon).toBe(false);
  });

  it('CARD-23 never shows less than nothing left, and groups closed loans', () => {
    const over = loan({ repayments: [pay(12000)] });
    expect(outstanding(over, now)).toBe(0);
    const marked = loan({ status: 'PAID' });
    expect(loanGroups([over, marked, car], now)).toMatchObject({ borrowed: [car], paid: [over, marked] });
    const long = loan({ principal: 5000000, interestRate: 0, isEmi: true, tenureMonths: 600, emiStartDate: '2026-12-31' });
    expect(scheduleForLoan(long)).toHaveLength(600);
    expect(scheduleForLoan(long)[2].dueDate).toBe('2027-02-28');
    expect(outstanding(long, now)).toBe(5000000);
  });

  it('CARD-24 (C3) uses the agreed total, or simple interest to today', () => {
    expect(outstanding(loan({ total: 12000, interestRate: 12, createdAt: '2025-01-01' }), now)).toBe(12000);
    expect(outstanding(loan({ interestRate: 12, createdAt: '2025-12-28T10:00:00+05:30' }), now)).toBe(11200);
    expect(outstanding(loan({ interestRate: 12, createdAt: '2027-02-01' }), now)).toBe(10000);
    expect(outstanding(loan({ createdAt: '2020-01-01' }), now)).toBe(10000);
  });

  it('adds up what is owed, due within 30 days and to receive', () => {
    const lent = loan({ type: 'GIVEN', principal: 500, total: 500, repaymentDate: '2026-12-01' });
    const s = loanSummary([car, personal, lent, loan({ repaymentDate: '2027-01-27' }), loan({ status: 'PAID' })], now);
    expect(s.until).toBe('2027-01-27');
    // Car: 26 Dec and 26 Jan. Personal: Oct, Nov, Dec, Jan.
    expect(s.due).toBe(14362 * 2 + 9603 * 4 + 10000);
    expect(s.toReceive).toBe(500);
  });

  it('FORM-15 suggests the rest of a part-paid instalment', () => {
    expect(loanDue({ ...personal, repayments: [pay(4801.5)] }, now)).toMatchObject({ suggested: 4801.5, lateAmount: 24007.5, late: 3 });
    expect(loanDue(loan({ repayments: [pay(4000)] }), now).suggested).toBe(6000);
  });

  it('FORM-13 a new loan of 7 lakh', () => {
    const emi = computeEmi(700000, 8.5, 60);
    const rows = buildSchedule({ principal: 700000, annualRatePercent: 8.5, tenureMonths: 60, startDate: '2027-01-26' });
    const total = Math.round(rows.reduce((t, r) => t + r.emi, 0) * 100) / 100;
    expect([emi, total, Math.round((total - 700000) * 100) / 100, rows.at(-1)?.dueDate]).toEqual([14361.57, 861694.34, 161694.34, '2031-12-26']);
  });
});
