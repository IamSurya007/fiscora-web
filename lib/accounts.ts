import type { Account } from '@/types';
import { amountText, parseAmount, parseNumber, parseOptionalAmount, sumAmounts } from './amount';

/** ARGB integer from the mobile app to a CSS colour. */
export const accountColor = (argb?: number) => `#${(argb ? argb & 0xffffff : 0x3d7fe8).toString(16).padStart(6, '0')}`;

export const accountTypes = [
  { value: 'bank', label: 'Bank' },
  { value: 'credit_card', label: 'Credit card' },
  { value: 'cash', label: 'Cash' },
  { value: 'wallet', label: 'Wallet' },
] as const;

/** "Bank •••• 1234" */
export const accountCaption = (a: Pick<Account, 'type' | 'accountNumberLast4'>) =>
  `${accountTypes.find((t) => t.value === a.type)?.label ?? 'Account'}${a.accountNumberLast4 ? ` •••• ${a.accountNumberLast4}` : ''}`;

/**
 * An account the app opened by itself (from an SMS, or the first one) that
 * nobody has given a balance: its 0 means "not known", not empty.
 */
export const isBalanceUnknown = (a: Pick<Account, 'id' | 'clientId' | 'type' | 'currentBalance'>) =>
  !a.currentBalance && a.type !== 'credit_card' && [a.id, a.clientId].some((id) => id === 'default_bank' || id?.startsWith('sms_acc_'));

export function accountTotals(accounts: Account[]) {
  const cards = accounts.filter((a) => a.type === 'credit_card');
  return {
    held: sumAmounts(accounts.filter((a) => a.type !== 'credit_card').map((a) => a.currentBalance || 0)),
    // An overpaid card is money the bank owes the user, not a smaller debt elsewhere.
    owed: sumAmounts(cards.map((a) => Math.max(0, a.currentBalance || 0))),
  };
}

export const accountGroups = (accounts: Account[]) =>
  [
    { title: 'Bank', accounts: accounts.filter((a) => a.type !== 'credit_card' && a.type !== 'cash' && a.type !== 'wallet') },
    { title: 'Cash and wallets', accounts: accounts.filter((a) => a.type === 'cash' || a.type === 'wallet') },
    { title: 'Cards', accounts: accounts.filter((a) => a.type === 'credit_card') },
  ].filter((g) => g.accounts.length > 0);

/** The colours an account can have, as the phone stores them. */
export const accountColors = [
  { name: 'Blue', value: 4282204136 },
  { name: 'Green', value: 4280015434 },
  { name: 'Red', value: 4290840894 },
  { name: 'Purple', value: 4287106042 },
  { name: 'Amber', value: 4294218760 },
  { name: 'Slate', value: 4283060121 },
  { name: 'Teal', value: 4279206792 },
  { name: 'Pink', value: 4292554624 },
];

/** The first colour no account has yet; with all in use, the one used least. */
export function nextColor(accounts: Pick<Account, 'colorValue'>[]): number {
  const uses = (value: number) => accounts.filter((a) => a.colorValue === value).length;
  return accountColors.reduce((best, c) => (uses(c.value) < uses(best.value) ? c : best)).value;
}

export interface AccountForm {
  type: Account['type'];
  name: string;
  balance: string;
  limit: string;
  dueDay: string;
  last4: string;
  ownership: NonNullable<Account['ownership']>;
  color: number;
}

export const startAccount = (account: Account | null, accounts: Account[]): AccountForm => ({
  type: account?.type ?? 'bank',
  name: account?.name ?? '',
  balance: account && !isBalanceUnknown(account) ? amountText(account.currentBalance) : '',
  limit: account?.creditLimit ? amountText(account.creditLimit) : '',
  dueDay: account?.dueDay ? String(account.dueDay) : '',
  last4: account?.accountNumberLast4 ?? '',
  ownership: account?.ownership ?? 'personal',
  color: account ? (account.colorValue ?? accountColors[0].value) : nextColor(accounts),
});

const balanceRules = { allowZero: true, allowNegative: true, such: '24,500' };

export function checkAccount(f: AccountForm, before?: AccountForm): Partial<Record<'name' | 'balance' | 'limit' | 'dueDay' | 'last4', string>> {
  const day = parseNumber(f.dueDay);
  const card = f.type === 'credit_card';
  return {
    name: f.name.trim() ? undefined : 'Enter a name',
    // One whose balance is not known yet can be renamed without making one up.
    balance: before && f.balance === before.balance ? undefined : parseAmount(f.balance, balanceRules).error,
    limit: card && parseOptionalAmount(f.limit).error ? 'Enter an amount, or leave it empty' : undefined,
    dueDay: card && day !== undefined && !(Number.isInteger(day) && day >= 1 && day <= 31) ? 'Enter a day from 1 to 31' : undefined,
    last4: /^\d{0,4}$/.test(f.last4.trim()) || f.last4 === before?.last4 ? undefined : 'Enter up to 4 digits',
  };
}

export function accountPayload(f: AccountForm) {
  const card = f.type === 'credit_card';
  return {
    name: f.name.trim(),
    type: f.type,
    currentBalance: f.balance.trim() ? parseAmount(f.balance, balanceRules).value! : undefined,
    creditLimit: card ? (parseOptionalAmount(f.limit).value ?? 0) : 0,
    dueDay: (card && parseNumber(f.dueDay)) || null,
    accountNumberLast4: f.last4.trim(),
    colorValue: f.color,
    ownership: f.ownership,
  };
}

/**
 * Only what was changed. The balance follows from the transactions, so sending
 * back the one the form was opened with would undo those synced since.
 */
export function accountChanges(before: AccountForm, after: AccountForm): Record<string, unknown> {
  const next = accountPayload(after);
  const from: Record<keyof typeof next, (keyof AccountForm)[]> = {
    name: ['name'], type: ['type'], currentBalance: ['balance'], creditLimit: ['limit', 'type'], dueDay: ['dueDay', 'type'],
    accountNumberLast4: ['last4'], colorValue: ['color'], ownership: ['ownership'],
  };
  return Object.fromEntries(
    (Object.keys(from) as (keyof typeof next)[]).filter((k) => from[k].some((f) => before[f] !== after[f]) && next[k] !== undefined).map((k) => [k, next[k]]),
  );
}
