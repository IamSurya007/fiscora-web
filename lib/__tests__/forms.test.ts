import { describe, expect, it } from 'vitest';
import { accountChanges, accountColors, accountPayload, accountTotals, checkAccount, isBalanceUnknown, nextColor, startAccount } from '@/lib/accounts';
import { authMessage } from '@/lib/authErrors';
import { checkInvestment, emptyInvestment, investmentChanges, investmentFormOf, investmentPayload } from '@/lib/investmentForm';
import { mobileNumber } from '@/lib/ledger';
import { checkLoan, emptyLoan, loanChanges, loanFormOf, loanPayload, loanPlan, NEVER_ENDS } from '@/lib/loanForm';
import type { Account, Investment, Loan } from '@/types';

const now = new Date('2026-12-28T10:00:00+05:30');
const none = (errors: object) => expect(Object.values(errors).filter(Boolean)).toEqual([]);

describe('loan form', () => {
  const emi = { ...emptyLoan(now), amount: '7,00,000', name: 'Car', isEmi: true, rate: '8.5', months: '60', emiStart: '2027-01-26' };

  it('FORM-13 works out what an EMI loan costs', () => {
    expect(emptyLoan(now).emiStart).toBe('2027-01-28');
    expect(loanPlan(emi)).toEqual({ computed: 14361.57, neverEnds: false, total: 861694.34, interest: 161694.34, last: '26 Dec 2031' });
    expect(loanPayload(emi, now)).toMatchObject({ total: 861694.34, emiAmount: null, tenureMonths: 60, emiDayOfMonth: 26, interestRate: 8.5 });
    expect(loanPayload(emi, now)).not.toHaveProperty('createdAt');
  });

  it('FORM-14 an EMI below the interest is refused, and switching EMI off drops only the EMI fields', () => {
    expect(checkLoan({ ...emi, emi: '4,000' }).emi).toBe(NEVER_ENDS);
    const off = { ...emi, emi: '4,000', isEmi: false };
    none(checkLoan(off));
    expect(loanPayload(off, now)).toMatchObject({ isEmi: false, total: 700000 });
    expect(loanPayload(off, now)).not.toHaveProperty('emiAmount');
    expect({ ...off, isEmi: true }).toEqual({ ...emi, emi: '4,000' });
  });

  it('checks each field', () => {
    expect(checkLoan(emptyLoan(now))).toMatchObject({ amount: expect.any(String), name: 'Enter a name' });
    expect(checkLoan({ ...emi, months: '601' }).months).toBeTruthy();
    expect(checkLoan({ ...emi, months: '1.5' }).months).toBeTruthy();
    expect(checkLoan({ ...emi, emiDay: '32' }).emiDay).toBeTruthy();
    expect(checkLoan({ ...emi, rate: '101' }).rate).toBeTruthy();
    expect(checkLoan({ ...emptyLoan(now), amount: '100', name: 'x', total: '90' }).total).toBeTruthy();
    none(checkLoan({ ...emi, rate: '', months: '600' }));
  });

  it('FORM-08 opening and saving unchanged changes nothing', () => {
    const loan: Loan = {
      id: 'l', type: 'GIVEN', name: 'R', principal: 10000, total: 12000, interestRate: 0, status: 'PARTIAL', notes: 'n', createdAt: '2026-01-31T20:00:00.000Z',
      repaymentDate: '2027-02-01T00:00:00.000Z', repayments: [{ id: 'r', date: '2026-12-01', amount: 5 }],
    };
    const f = loanFormOf(loan);
    expect(f).toMatchObject({ total: '12,000', start: '2026-02-01', due: '2027-02-01' });
    expect(loanChanges(f, { ...f })).toEqual({});
    expect(loanChanges(f, { ...f, due: '' })).toEqual({ repaymentDate: null });
    expect(loanChanges(f, { ...f, name: 'S' })).toEqual({ name: 'S' });
    expect(loanChanges(f, { ...f, start: '2026-02-02' })).toEqual({ createdAt: '2026-02-01T18:30:00.000Z' });
    const withEmi = loanFormOf({ ...loan, isEmi: true, tenureMonths: 12, emiAmount: 1000, emiStartDate: '2026-02-28', emiDayOfMonth: 31, total: 12000 });
    expect(withEmi).toMatchObject({ emiDay: '31', emi: '1,000', total: '' });
    expect(loanChanges(withEmi, { ...withEmi })).toEqual({});
  });
});

describe('investment form', () => {
  const inv = (over: Partial<Investment>): Investment => ({ id: 'i', type: 'SIP', name: 'x', monthlyAmount: 10000, principal: 1200000, durationMonths: 120, startDate: '2025-04-05', maturityDate: '2035-04-05', maturityAmount: 1200000, currentValue: 226400, ...over });

  it('FORM-08 opening and saving unchanged changes nothing', () => {
    for (const i of [
      inv({}), inv({ type: 'MF', monthlyAmount: 0, principal: 5000, maturityAmount: 5000 }), inv({ type: 'FD', monthlyAmount: 0, maturityAmount: 9, maturityDate: '2031-01-01' }),
      inv({ type: 'RD', currentValue: null, interestRate: 7.1, maturityAmount: 1500000 }), inv({ type: 'GOLD', monthlyAmount: 0 }),
    ]) {
      const f = investmentFormOf(i);
      none(checkInvestment(f));
      expect(investmentChanges(f, { ...f })).toEqual({});
    }
  });

  it('FORM-17 monthly and one-time funds, and clearing the value', () => {
    const base = { ...emptyInvestment(now), type: 'MF', amount: '5,000', name: 'x', months: '12', value: '5,500' };
    const monthly = investmentPayload({ ...base, monthly: true });
    const once = investmentPayload({ ...base, monthly: false });
    expect(monthly).toMatchObject({ monthlyAmount: 5000, principal: 60000, currentValue: 5500 });
    expect(once).toMatchObject({ monthlyAmount: 0, principal: 5000, maturityAmount: 5000 });
    expect(investmentFormOf({ id: 'i', ...monthly } as Investment).monthly).toBe(true);
    expect(investmentFormOf({ id: 'i', ...once } as Investment).monthly).toBe(false);
    const f = investmentFormOf(inv({}));
    expect(investmentChanges(f, { ...f, value: '' })).toEqual({ currentValue: null });
  });

  it('FORM-18 a SIP without a rate has no estimate', () => {
    expect(investmentPayload({ ...emptyInvestment(now), type: 'SIP', amount: '5,000', name: 'x', months: '12' })).toMatchObject({ interestRate: 0, maturityAmount: 60000 });
  });

  it('checks each field', () => {
    expect(checkInvestment({ ...emptyInvestment(now), months: '0', rate: '-1', end: '2020-01-01', maturity: 'abc', start: '2026-01-01' })).toMatchObject({
      amount: expect.any(String), name: expect.any(String), months: expect.any(String), rate: expect.any(String), end: expect.any(String), maturity: expect.any(String),
    });
  });
});

describe('accounts', () => {
  const account = (over: Partial<Account> = {}): Account => ({ id: 'a', name: 'HDFC', type: 'bank', currentBalance: -250.5, colorValue: accountColors[0].value, ...over });

  it('FORM-08 opening and saving unchanged changes nothing', () => {
    for (const a of [account(), account({ type: 'credit_card', creditLimit: 100, dueDay: 31, accountNumberLast4: '12' }), account({ colorValue: undefined }), account({ clientId: 'default_bank', currentBalance: 0 })]) {
      const f = startAccount(a, []);
      none(checkAccount(f, f));
      expect(accountChanges(f, { ...f })).toEqual({});
    }
  });

  it('WEB-92 an unknown balance is not zero, and a card in credit is not debt', () => {
    const unknown = account({ clientId: 'sms_acc_1', currentBalance: 0 });
    expect(isBalanceUnknown(unknown)).toBe(true);
    expect(startAccount(unknown, []).balance).toBe('');
    expect(isBalanceUnknown(account({ currentBalance: 0 }))).toBe(false);
    expect(accountTotals([account({ type: 'credit_card', currentBalance: -300 }), account({ type: 'credit_card', currentBalance: 200 }), account({ currentBalance: 0.1 }), account({ currentBalance: 0.2 })])).toEqual({ held: 0.3, owed: 200 });
  });

  it('checks, and drops card fields from other accounts', () => {
    const f = { ...startAccount(null, []), name: 'x', balance: '-1,000', limit: '5,000', dueDay: '9' };
    none(checkAccount(f));
    expect(accountPayload(f)).toMatchObject({ currentBalance: -1000, creditLimit: 0, dueDay: null });
    expect(accountPayload({ ...f, type: 'credit_card' })).toMatchObject({ creditLimit: 5000, dueDay: 9 });
    expect(checkAccount({ ...f, type: 'credit_card', dueDay: '32', last4: '12a' })).toMatchObject({ dueDay: expect.any(String), last4: expect.any(String) });
    expect(nextColor([account()])).toBe(accountColors[1].value);
    expect(nextColor(accountColors.map((c) => ({ colorValue: c.value })))).toBe(accountColors[0].value);
  });
});

describe('small checks', () => {
  it('reads a mobile number however it is written', () => {
    expect(['+91 98765 43210', '09876543210', '9876543210', '(+91) 98765-43210'].map(mobileNumber)).toEqual(Array(4).fill('9876543210'));
    expect(['', '12345', '1876543210', '98765432101'].map(mobileNumber)).toEqual(Array(4).fill(null));
  });

  it('sign-in errors say nothing technical', () => {
    expect(authMessage({ code: 'auth/user-not-found' })).toBe(authMessage({ code: 'auth/wrong-password' }));
    expect(authMessage({ code: 'auth/popup-closed-by-user' })).toBeUndefined();
    expect(authMessage(new Error('Firebase: secret'))).toBe("Couldn't sign you in. Try again.");
  });
});
