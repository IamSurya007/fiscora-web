import { describe, expect, it, vi } from 'vitest';
import { CategoryRegistry } from '@/lib/categories';
import { SYSTEM_CATEGORIES } from '@/lib/categories.generated';
import { changedFields, checkForm, defaultAccount, splitGap, startForm, toPayload, type TransactionForm } from '@/lib/transactionForm';
import { recentCategories, spokenTransaction, transactionCategory, transactionKind, transactionTag, transactionTitle } from '@/lib/transactions';
import type { Account, Expense } from '@/types';

vi.mock('@/lib/api', () => ({ default: {} }));

const categories = new CategoryRegistry(SYSTEM_CATEGORIES.map((c) => ({ ...c, isSystem: true, isHidden: false })));
const accounts: Account[] = [
  { id: 'a1', clientId: 'phone-1', name: 'HDFC', type: 'bank', currentBalance: 1 },
  { id: 'a2', name: 'Cash', type: 'cash', currentBalance: 1 },
  { id: 'a3', name: 'Shop', type: 'bank', currentBalance: 1, ownership: 'business' },
];
const expense = (over: Partial<Expense> = {}): Expense => ({
  id: 't', amount: 460, category: 'Food & Dining', categoryId: 'food', subcategoryId: 'food.cafe', date: '2026-12-28T04:30:00.000Z', method: 'UPI', source: 'MANUAL',
  merchant: 'Cafe', accountId: 'phone-1', isCountedAsSpend: true, scope: 'personal', ...over,
});
const form = (over: Partial<TransactionForm> = {}): TransactionForm => ({ ...startForm(null, categories), accountId: 'a2', amount: '100', ...over });

describe('transaction rows', () => {
  it('CARD-10 one tag, the most useful one', () => {
    const splits = [{ categoryId: 'food', amount: 1 }, { categoryId: 'shopping', amount: 2 }];
    expect(transactionTag(expense({ needsReview: true, scope: 'business', splits }))).toEqual({ text: 'To review', review: true });
    expect(transactionTag(expense({ isCountedAsSpend: false, scope: 'business' }))?.text).toBe('Not counted');
    expect(transactionTag(expense({ scope: 'business', splits }))?.text).toBe('Business');
    expect(transactionTag(expense({ splits }))?.text).toBe('Split in 2');
    expect(transactionTag(expense({ spreadMonths: 6 }))?.text).toBe('Over 6 months');
    expect(transactionTag(expense())).toBeNull();
    expect(transactionTag(expense({ transferAccountId: 'a2', isCountedAsSpend: false }))).toBeNull();
  });

  it('titles, categories and the spoken sentence', () => {
    expect(transactionTitle(expense({ transferAccountId: 'a2' }), categories, accounts)).toBe('HDFC to Cash');
    expect(transactionTitle(expense({ merchant: ' ', note: 'Lunch' }), categories)).toBe('Lunch');
    expect(transactionTitle(expense({ merchant: '', note: '', subcategoryId: null }), categories)).toBe(categories.byId('food')!.name);
    const three = ['food', 'shopping', 'travel'].map((categoryId) => ({ categoryId, amount: 1 }));
    expect(transactionCategory(expense({ splits: three }), categories)).toMatch(/ and more$/);
    expect(transactionKind(expense({ amount: -1 }))).toBe('income');
    expect(transactionKind(expense({ is_counted_as_spend: false }))).toBe('excluded');
    expect(spokenTransaction('Cafe', 'Coffee', expense({ needsReview: true }), '₹460', 'HDFC')).toBe('Cafe, Coffee, spent ₹460, to review, 28 December, HDFC');
  });

  it('recent categories leave out transfers, repeats and the other kind', () => {
    const list = [expense(), expense(), expense({ transferAccountId: 'a2', categoryId: 'transfers' }), expense({ amount: -1, categoryId: 'income', subcategoryId: null }), expense({ categoryId: 'shopping', subcategoryId: null })];
    expect(recentCategories(list, categories, 'expense', 4).map((c) => c.categoryId)).toEqual(['food', 'shopping']);
    expect(recentCategories(list, categories, 'expense', 1)).toHaveLength(1);
  });
});

describe('transaction form', () => {
  it('FORM-08 opening and saving unchanged changes nothing', () => {
    for (const t of [
      expense(),
      expense({ method: 'NETBANKING', amount: -5000, scope: 'business', tdsAmount: 500, categoryId: 'income', subcategoryId: null, category: 'Income' }),
      expense({ spreadMonths: 9, note: ' two spaces ', merchant: undefined }),
      expense({ splits: [{ categoryId: 'food', amount: 60.5 }, { categoryId: 'shopping', subcategoryId: 'shopping.gone', amount: 399.5 }] }),
      expense({ transferAccountId: 'a2', isCountedAsSpend: false }),
      expense({ isCountedAsSpend: false, categoryId: 'my-own', subcategoryId: undefined, category: 'Mine' }),
      expense({ categoryId: null, category: 'Food' }),
    ]) {
      const f = startForm(t, categories);
      expect(checkForm(f, accounts)).toEqual({ amount: undefined });
      expect(changedFields(toPayload(f, categories, accounts), toPayload({ ...f }, categories, accounts))).toEqual({});
    }
  });

  it('sends fields that belong together, together', () => {
    const f = startForm(expense({ amount: -100, categoryId: 'income', category: 'Income' }), categories);
    const before = toPayload(f, categories, accounts);
    expect(Object.keys(changedFields(before, toPayload({ ...f, amount: '200' }, categories, accounts))).sort()).toEqual(['amount', 'isCredit', 'splits']);
    expect(changedFields(before, toPayload({ ...f, note: 'x' }, categories, accounts))).toEqual({ note: 'x' });
  });

  it('FORM-06 changing the kind keeps what was typed', () => {
    const f = form({ merchant: 'Cafe', note: 'n' });
    const there = { ...f, kind: 'transfer' as const, transferTo: 'a1' };
    expect(toPayload(there, categories, accounts)).toMatchObject({ transferAccountId: 'a1', isCountedAsSpend: false, categoryId: 'transfers', merchant: 'Cafe', isCredit: false });
    expect(toPayload({ ...there, kind: 'expense' }, categories, accounts)).toMatchObject({ transferAccountId: '', isCountedAsSpend: true, amount: 100 });
  });

  it('FORM-07 and WEB-53: a split adds up to the paisa', () => {
    const parts = (...amounts: string[]) => amounts.map((amount, i) => ({ category: { categoryId: i ? 'shopping' : 'food', subcategoryId: null }, amount }));
    expect(splitGap({ amount: '4,310', splits: parts('2,860', '1,400') })).toBe(50);
    expect(checkForm(form({ amount: '4,310', splits: parts('2,860', '1,400') }), accounts).splits).toMatch(/add up/);
    expect(checkForm(form({ amount: '4,310', splits: parts('2,860', '1,450') }), accounts).splits).toBeUndefined();
    expect(splitGap({ amount: '100', splits: parts('33.33', '33.33', '33.33') })).toBe(0.01);
    expect(splitGap({ amount: '100', splits: parts('33.33', '33.33', '33.34') })).toBe(0);
    expect(splitGap({ amount: '100', splits: parts('70', '40') })).toBe(-10);
    expect(checkForm(form({ splits: [{ category: null, amount: '100' }] }), accounts).splits).toMatch(/Choose a category/);
  });

  it('WEB-52 a transfer needs two different accounts', () => {
    expect(checkForm(form({ kind: 'transfer' }), accounts).transferTo).toMatch(/Choose the account/);
    expect(checkForm(form({ kind: 'transfer', transferTo: 'a2' }), accounts).transferTo).toMatch(/different account/);
    expect(checkForm(form({ kind: 'transfer', transferTo: 'a1' }), accounts).transferTo).toBeUndefined();
  });

  it('uses the account typed with last, then the first', () => {
    expect(defaultAccount(accounts, [expense({ accountId: 'a2', createdAt: '2026-12-02' }), expense({ createdAt: '2026-12-01' }), expense({ source: 'SMS', accountId: 'a3', createdAt: '2026-12-05' })])).toBe('a2');
    expect(defaultAccount(accounts, [expense({ accountId: 'gone' })])).toBe('phone-1');
    expect(defaultAccount([], [])).toBe('default_bank');
    // The empty account every user starts with comes after one they added.
    const start = { ...accounts[0], id: 's', clientId: 'default_bank', currentBalance: 0 };
    expect(defaultAccount([start, accounts[1]], [])).toBe('a2');
    expect(defaultAccount([start], [])).toBe('default_bank');
  });

  it('a blank category uses the suggestion, then Other', () => {
    expect(toPayload(form(), categories, accounts, { categoryId: 'food', subcategoryId: null }).categoryId).toBe('food');
    expect(toPayload(form(), categories, accounts).categoryId).toBe('misc');
    expect(toPayload(form({ accountId: 'a3' }), categories, accounts).scope).toBe('business');
  });
});
