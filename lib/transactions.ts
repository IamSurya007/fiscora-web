import type { Account, Expense } from '@/types';
import type { Category, CategoryRegistry } from './categories';
import { spokenDay } from './dates';

type Flags = Pick<Expense, 'amount' | 'transferAccountId' | 'isCountedAsSpend' | 'is_counted_as_spend'>;

export const isCounted = (t: Pick<Expense, 'isCountedAsSpend' | 'is_counted_as_spend'>) => t.isCountedAsSpend !== false && t.is_counted_as_spend !== false;

export type TransactionKind = 'spend' | 'income' | 'transfer' | 'excluded';

/** How a transaction is shown: money out has no sign, money in is green with "+". */
export function transactionKind(t: Flags): TransactionKind {
  if (t.transferAccountId) return 'transfer';
  if (!isCounted(t)) return 'excluded';
  return t.amount < 0 ? 'income' : 'spend';
}

export const amountClass: Record<TransactionKind, string> = {
  spend: '',
  income: 'text-income-green',
  transfer: 'text-text-secondary',
  excluded: 'text-text-secondary',
};

/** The one thing worth saying beside the amount; the first that applies. */
export function transactionTag(t: Expense): { text: string; review?: boolean } | null {
  if (t.needsReview) return { text: 'To review', review: true };
  if (t.transferAccountId) return null;
  if (!isCounted(t)) return { text: 'Not counted' };
  if (t.scope === 'business') return { text: 'Business' };
  if (t.splits && t.splits.length > 1) return { text: `Split in ${t.splits.length}` };
  if ((t.spreadMonths ?? 1) > 1) return { text: `Over ${t.spreadMonths} months` };
  return null;
}

/** Transactions store the id devices use for an account, which is its clientId when it has one. */
export const accountKey = (a: Pick<Account, 'id' | 'clientId'>) => a.clientId || a.id;
export const findAccount = (accounts: Account[], id?: string | null) => (id ? accounts.find((a) => accountKey(a) === id || a.id === id) : undefined);
/** The API lists every account that is not removed. [loaded]: that list is here, even if it is empty. */
export const isRemovedAccount = (accounts: Account[], id: string | null | undefined, loaded = accounts.length > 0) => loaded && !!id && !findAccount(accounts, id);
export const accountName = (accounts: Account[], id?: string | null, loaded?: boolean) =>
  findAccount(accounts, id)?.name ?? (isRemovedAccount(accounts, id, loaded) ? 'Removed account' : !id || id === 'default_bank' ? 'Default Bank Account' : 'Another account');

const categoryName = ({ parent, sub }: { parent: Category; sub?: Category }) => (sub ?? parent).name;

/** What the category column says: the name, or up to two parts of a split. */
export function transactionCategory(t: Expense, categories: CategoryRegistry): string {
  if (t.transferAccountId) return 'Transfer';
  if (t.splits && t.splits.length > 1) {
    const names = [...new Set(t.splits.map((l) => categoryName(categories.resolve({ ...l, amount: t.amount }))))];
    return names.length > 2 ? `${names.slice(0, 2).join(', ')} and more` : names.join(', ');
  }
  return categoryName(categories.resolve(t));
}

export function transactionTitle(t: Expense, categories: CategoryRegistry, accounts: Account[] = [], loaded?: boolean): string {
  if (t.transferAccountId) return `${accountName(accounts, t.accountId, loaded)} to ${accountName(accounts, t.transferAccountId, loaded)}`;
  return t.merchant?.trim() || t.note?.trim() || transactionCategory(t, categories);
}

const verbs: Record<TransactionKind, string> = { spend: 'spent', income: 'received', transfer: 'transferred', excluded: '' };

/** "BigBasket, Groceries, spent ₹1,846.50, to review, 28 December, HDFC Salary" */
export function spokenTransaction(title: string, category: string, t: Expense, amount: string, account?: string): string {
  const verb = verbs[transactionKind(t)];
  return [title, title === category ? '' : category, `${verb} ${amount}`.trim(), transactionTag(t)?.text.toLowerCase(), spokenDay(t.date), account].filter(Boolean).join(', ');
}

export interface CategoryValue {
  categoryId: string;
  subcategoryId: string | null;
}

export const sameCategory = (a: CategoryValue | null | undefined, b: CategoryValue | null | undefined) =>
  !!a && !!b && a.categoryId === b.categoryId && (a.subcategoryId ?? null) === (b.subcategoryId ?? null);

/** The most detailed categories used lately, newest first, of one kind and without repeats. */
export function recentCategories(list: Expense[], categories: CategoryRegistry, kind: 'expense' | 'income', max: number): CategoryValue[] {
  const found: CategoryValue[] = [];
  for (const t of list) {
    if (t.transferAccountId || !t.categoryId) continue;
    const parent = categories.byId(t.categoryId);
    if (!parent || parent.isHidden || parent.kind !== kind) continue;
    const value = { categoryId: t.categoryId, subcategoryId: t.subcategoryId || null };
    if (!found.some((f) => sameCategory(f, value))) found.push(value);
    if (found.length === max) break;
  }
  return found;
}

/** The fields that file a transaction under a category. */
export function categoryFields(value: CategoryValue, categories: CategoryRegistry) {
  const sub = categories.byId(value.subcategoryId);
  return {
    category: categories.byId(value.categoryId)?.name ?? value.categoryId,
    categoryId: value.categoryId,
    subcategoryId: value.subcategoryId ?? undefined,
    subcategory: sub?.name,
  };
}

export const categoryLabel = (value: CategoryValue, categories: CategoryRegistry) =>
  (categories.byId(value.subcategoryId) ?? categories.byId(value.categoryId))?.name ?? 'Other';

export const methods = [
  { value: 'UPI', label: 'UPI' },
  { value: 'CARD', label: 'Card' },
  { value: 'CASH', label: 'Cash' },
  { value: 'NET_BANKING', label: 'Net banking' },
  { value: 'CHEQUE', label: 'Cheque' },
];

export const sources: Record<string, { from: string; ask: string }> = {
  SMS: { from: 'Bank SMS', ask: 'Read from a bank SMS. Is this right?' },
  NOTIFICATION: { from: 'UPI app', ask: 'Read from a UPI app. Is this right?' },
  OCR: { from: 'Receipt', ask: 'Read from a receipt. Is this right?' },
};
