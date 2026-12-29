import type { Account, Expense } from '@/types';
import { isBalanceUnknown } from './accounts';
import { amountText, parseAmount, sumAmounts, toPaise } from './amount';
import type { CategoryRegistry } from './categories';
import { DEFAULT_CREDIT_CATEGORY_ID, DEFAULT_DEBIT_CATEGORY_ID } from './categories.generated';
import { fromDateTimeField, toDateTimeField } from './dates';
import { accountKey, categoryFields, findAccount, isCounted, type CategoryValue } from './transactions';

export type FormKind = 'expense' | 'income' | 'transfer';

export interface TransactionForm {
  kind: FormKind;
  amount: string;
  /** Chosen by hand; null means the merchant's rule or the fallback decides. */
  category: CategoryValue | null;
  merchant: string;
  accountId: string;
  transferTo: string;
  date: string;
  /** '' follows the account. */
  scope: '' | 'personal' | 'business';
  splits: { category: CategoryValue | null; amount: string }[];
  method: string;
  spreadMonths: string;
  tds: string;
  note: string;
  counted: boolean;
}

/** The account the last transaction added by hand used, else the first one the user set up. */
export function defaultAccount(accounts: Account[], history: Expense[]): string {
  const last = history
    .filter((t) => t.source === 'MANUAL' && !t.transferAccountId && findAccount(accounts, t.accountId))
    .sort((a, b) => (b.createdAt ?? b.date).localeCompare(a.createdAt ?? a.date))[0];
  const account = findAccount(accounts, last?.accountId) ?? accounts.find((a) => !isBalanceUnknown(a)) ?? accounts[0];
  return account ? accountKey(account) : 'default_bank';
}

export function startForm(t: Expense | null, categories: CategoryRegistry): TransactionForm {
  if (!t) {
    return {
      kind: 'expense', amount: '', category: null, merchant: '', accountId: '', transferTo: '', date: toDateTimeField(), scope: '',
      splits: [], method: 'UPI', spreadMonths: '1', tds: '', note: '', counted: true,
    };
  }
  const { parent, sub } = categories.resolve(t);
  return {
    kind: t.transferAccountId ? 'transfer' : t.amount < 0 ? 'income' : 'expense',
    amount: amountText(Math.abs(t.amount)),
    category: t.transferAccountId ? null : { categoryId: t.categoryId || parent.id, subcategoryId: t.categoryId ? (t.subcategoryId ?? null) : (sub?.id ?? null) },
    merchant: t.merchant ?? '',
    accountId: t.accountId || 'default_bank',
    transferTo: t.transferAccountId ?? '',
    date: toDateTimeField(t.date),
    scope: t.scope ?? 'personal',
    splits: (t.splits ?? []).map((l) => ({ category: { categoryId: l.categoryId, subcategoryId: l.subcategoryId ?? null }, amount: amountText(l.amount) })),
    method: t.method || 'UPI',
    spreadMonths: String(t.spreadMonths ?? 1),
    tds: t.tdsAmount ? amountText(t.tdsAmount) : '',
    note: t.note ?? '',
    counted: isCounted(t),
  };
}

export const scopeOf = (f: TransactionForm, accounts: Account[]) =>
  f.scope || (findAccount(accounts, f.accountId)?.ownership === 'business' ? 'business' : 'personal');

/** What is missing from, or too much in, the parts of a split. */
export function splitGap(f: Pick<TransactionForm, 'amount' | 'splits'>): number {
  const of = (text: string) => parseAmount(text).value ?? 0;
  return toPaise(of(f.amount) - sumAmounts(f.splits.map((l) => of(l.amount))));
}

export type FormErrors = Partial<Record<'amount' | 'transferTo' | 'splits' | 'date' | 'tds', string>>;

export function checkForm(f: TransactionForm, accounts: Account[]): FormErrors {
  const errors: FormErrors = { amount: parseAmount(f.amount).error };
  if (!f.date) errors.date = 'Enter a date';
  if (f.kind === 'transfer') {
    if (!f.transferTo) errors.transferTo = 'Choose the account the money went to';
    else if (f.transferTo === f.accountId) errors.transferTo = 'Choose a different account from the one above';
  } else if (f.splits.length) {
    if (f.splits.some((l) => !l.category)) errors.splits = 'Choose a category for each part of the split.';
    else if (f.splits.some((l) => parseAmount(l.amount).error)) errors.splits = 'Enter an amount for each part of the split.';
    else if (!errors.amount && splitGap(f) !== 0) errors.splits = 'The parts of the split must add up to the amount.';
  }
  if (hasTds(f, accounts) && f.tds.trim()) errors.tds = parseAmount(f.tds, { allowZero: true, such: '1,000' }).error;
  return errors;
}

export const hasTds = (f: TransactionForm, accounts: Account[]) => f.kind === 'income' && scopeOf(f, accounts) === 'business';

/** The request for a form that has passed checkForm. [suggested] is the category of the merchant's rule. */
export function toPayload(f: TransactionForm, categories: CategoryRegistry, accounts: Account[], suggested: CategoryValue | null = null) {
  const transfer = f.kind === 'transfer';
  const income = f.kind === 'income';
  const fallback = { categoryId: income ? DEFAULT_CREDIT_CATEGORY_ID : DEFAULT_DEBIT_CATEGORY_ID, subcategoryId: null };
  const split = !transfer && f.splits.length > 0;
  const chosen = transfer
    ? { categoryId: 'transfers', subcategoryId: 'transfers.self' }
    : (f.category ?? (split ? f.splits[0].category : null) ?? suggested ?? fallback);
  const counted = !transfer && f.counted;
  return {
    amount: parseAmount(f.amount).value!,
    isCredit: income,
    // Blank turns a transfer back into an ordinary transaction.
    transferAccountId: transfer ? f.transferTo : '',
    ...categoryFields(chosen, categories),
    note: f.note.trim(),
    date: fromDateTimeField(f.date),
    method: f.method,
    merchant: f.merchant.trim(),
    accountId: f.accountId || 'default_bank',
    isCountedAsSpend: counted,
    is_counted_as_spend: counted,
    scope: scopeOf(f, accounts),
    spreadMonths: f.kind === 'expense' ? Number(f.spreadMonths) || 1 : 1,
    splits: split
      ? f.splits.map((l) => ({ categoryId: l.category!.categoryId, ...(l.category!.subcategoryId && { subcategoryId: l.category!.subcategoryId }), amount: parseAmount(l.amount).value! }))
      : [],
    ...(hasTds(f, accounts) && { tdsAmount: parseAmount(f.tds, { allowZero: true }).value ?? null }),
  };
}

type Payload = ReturnType<typeof toPayload>;

/** Fields that only make sense together: sending one means sending all. */
const groups: (keyof Payload)[][] = [
  ['category', 'categoryId', 'subcategoryId', 'subcategory'],
  ['amount', 'isCredit', 'splits'],
  ['isCountedAsSpend', 'is_counted_as_spend'],
];

/** Only what the user changed, so nothing another device stored is written over. */
export function changedFields(before: Payload, after: Payload): Partial<Payload> {
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])] as (keyof Payload)[];
  const changed = new Set(keys.filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k])));
  for (const group of groups) if (group.some((k) => changed.has(k))) group.forEach((k) => changed.add(k));
  return Object.fromEntries([...changed].map((k) => [k, after[k]])) as Partial<Payload>;
}
