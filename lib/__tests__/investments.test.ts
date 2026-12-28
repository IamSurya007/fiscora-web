import { describe, expect, it } from 'vitest';
import { investmentCard, investmentGroups, investmentSummary, maturityValue, monthsSoFar, timeLeft } from '@/lib/investments';
import type { Investment } from '@/types';

const now = new Date('2026-12-28T10:00:00+05:30');
const inv = (over: Partial<Investment>): Investment => ({ id: 'i', type: 'FD', principal: 100000, monthlyAmount: 0, maturityAmount: 100000, durationMonths: 12, ...over });
const sip = inv({ type: 'SIP', monthlyAmount: 10000, principal: 1200000, maturityAmount: 1200000, durationMonths: 120, startDate: '2025-04-05T00:00:00.000Z', maturityDate: '2035-04-05T00:00:00.000Z' });

describe('investments', () => {
  it('CARD-30 a SIP with a value', () => {
    const c = investmentCard({ ...sip, currentValue: 226400 }, now);
    expect(c).toMatchObject({ amount: 226400, word: 'current value', progress: 'Month 21 of 120', extra: { amount: 10000, after: 'a month' }, value: 'update' });
    expect(c.bar).toBe(17.5);
    expect(sip.monthlyAmount! * monthsSoFar(sip, now)).toBe(210000);
    expect(JSON.stringify(c)).not.toMatch(/invested|1200000/i);
  });

  it('CARD-31 a SIP without a value shows no estimate', () => {
    const c = investmentCard({ ...sip, interestRate: 12, maturityAmount: 2323391 }, now);
    expect(c).toMatchObject({ amount: 10000, word: 'a month', note: 'No current value yet', value: 'add' });
    expect(c.extra).toBeUndefined();
  });

  it('CARD-32 picks the layout by monthly amount, not by type', () => {
    const dates = { startDate: '2026-01-01', maturityDate: '2029-02-28' };
    expect(investmentCard(inv({ ...dates, principal: 250000, maturityAmount: 284320 }), now)).toMatchObject({
      amount: 250000, word: 'deposited', progress: '2 yr 2 mo left', extra: { amount: 284320, after: 'at maturity' },
    });
    expect(investmentCard(inv({ ...dates, type: 'PPF' }), now)).toMatchObject({ word: 'deposited', note: 'No maturity amount' });
    expect(investmentCard(inv({ ...dates, maturityAmount: 0 }), now).note).toBe('No maturity amount');
    expect(investmentCard(inv({ type: 'RD', monthlyAmount: 5000, principal: 300000, maturityAmount: 351087.5, durationMonths: 60, startDate: '2024-08-10', maturityDate: '2029-08-10' }), now)).toMatchObject({
      amount: 5000, word: 'a month', progress: 'Month 29 of 60', extra: { amount: 351087.5, after: 'at maturity' },
    });
    // A fund made on the web: one-time money, no monthly amount.
    expect(investmentCard(inv({ ...dates, type: 'MF', monthlyAmount: undefined }), now)).toMatchObject({ amount: 100000, note: 'No current value yet', value: 'add' });
    expect(() => investmentCard({ id: 'x', type: 'NEW' }, now)).not.toThrow();
  });

  it('CARD-33 a deposit maturing tomorrow, today and yesterday', () => {
    const on = (maturityDate: string) => investmentCard(inv({ startDate: '2026-01-01', maturityDate, maturityAmount: 107000 }), now);
    expect(on('2026-12-29')).toMatchObject({ soon: 'Matures in 1 day', amount: 100000, matured: false });
    expect(on('2026-12-28')).toMatchObject({ amount: 107000, word: 'at maturity', note: 'Matured on 28 Dec. Check that it reached your account.' });
    expect(on('2026-12-27').note).toContain('Matured on 27 Dec.');
    expect(on('2026-12-27').bar).toBeUndefined();
  });

  it('a finished SIP keeps its value and never shows an estimate as money', () => {
    const done = { ...sip, maturityDate: '2026-12-03', maturityAmount: 2323391 };
    expect(investmentCard(done, now)).toMatchObject({ amount: 10000, note: 'Ended on 3 Dec.' });
    expect(investmentCard({ ...done, currentValue: 5 }, now)).toMatchObject({ amount: 5, word: 'current value' });
  });

  it('CARD-34 a one-time value below, equal to and above what was put in', () => {
    const at = (currentValue: number) => investmentCard(inv({ type: 'MF', principal: 60000, currentValue, startDate: '2026-01-01', maturityDate: '2028-01-01' }), now);
    expect(at(71500).extra).toEqual({ amount: 11500, before: 'Up', on: 60000 });
    expect(at(50000).extra).toEqual({ amount: 10000, before: 'Down', on: 60000 });
    expect([at(60000).note, at(60000).extra]).toEqual(['Same as you put in', undefined]);
    expect(at(0).extra).toEqual({ amount: 60000, before: 'Down', on: 60000 });
  });

  it('CARD-35 counts a month on the last day of February', () => {
    const start = { ...sip, startDate: '2026-01-31' };
    expect(monthsSoFar(start, new Date('2026-02-27T12:00:00+05:30'))).toBe(1);
    expect(monthsSoFar(start, new Date('2026-02-28T00:01:00+05:30'))).toBe(2);
    expect(monthsSoFar(start, new Date('2026-03-30T12:00:00+05:30'))).toBe(2);
    expect(monthsSoFar(start, new Date('2026-03-31T12:00:00+05:30'))).toBe(3);
    expect(monthsSoFar({ ...start, startDate: '2027-01-01' }, now)).toBe(0);
    expect(monthsSoFar({ ...start, durationMonths: 3 }, now)).toBe(3);
  });

  it('adds up only what can be added up', () => {
    const fd = inv({ id: 'fd', startDate: '2026-01-01', maturityDate: '2027-01-16' });
    const list = [sip, fd, inv({ type: 'MF', currentValue: 1, maturityDate: '2028-01-01' }), inv({ maturityDate: '2026-12-01' })];
    expect(investmentSummary(list, now)).toEqual({ deposits: 100000, monthly: 10000, next: fd });
    expect(investmentGroups(list, now).matured).toHaveLength(1);
  });

  it('says how long is left', () => {
    expect(timeLeft('2027-01-27', now)).toBe('30 days left');
    expect(timeLeft('2027-12-28', now)).toBe('1 yr left');
    expect(timeLeft('2027-02-28', now)).toBe('2 mo left');
  });

  it('works out the same maturity as the phone app', () => {
    expect(Math.round(maturityValue('SIP', 10000, 120, 12))).toBe(2323391);
    expect(maturityValue('RD', 5000, 60, 0)).toBe(300000);
    expect(maturityValue('RD', 5000, 12, 7)).toBe(62275);
    expect(maturityValue('RD', 0, 12, 7)).toBe(0);
  });
});
