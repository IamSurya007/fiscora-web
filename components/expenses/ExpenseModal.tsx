'use client';

import { useEffect, useState } from 'react';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Button from '@/components/ui/Button';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import type { Account, Expense } from '@/types';
import CategoryPicker, { CategoryValue } from '@/components/categories/CategoryPicker';
import { resolveLegacyCategory, useCategories } from '@/lib/categories';

interface ExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  expense?: Expense | null; // if provided, we're editing
}

const methodOptions = [
  { value: 'CASH', label: 'Cash' },
  { value: 'UPI', label: 'UPI' },
  { value: 'CARD', label: 'Card' },
  { value: 'NET_BANKING', label: 'Net Banking' },
  { value: 'CHEQUE', label: 'Cheque' },
];


// datetime-local inputs take local time. toISOString() is UTC, which shifted
// every saved expense by the UTC offset (5h30m earlier in IST) on each edit.
function toInputDate(dateStr?: string) {
  const d = dateStr ? new Date(dateStr) : new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export default function ExpenseModal({
  isOpen,
  onClose,
  onSuccess,
  expense,
}: ExpenseModalProps) {
  const isEdit = !!expense?.id;
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [form, setForm] = useState({
    amount: '',
    isCredit: false,
    isTransfer: false,
    transferTo: '',
    category: '',
    note: '',
    date: toInputDate(),
    method: 'UPI',
    merchant: '',
    source: 'MANUAL',
    accountId: 'default_bank',
    isCountedAsSpend: true,
    // '' = follow the account's ownership (business account -> business).
    scope: '' as '' | 'personal' | 'business',
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const categories = useCategories();
  const [categoryValue, setCategoryValue] = useState<CategoryValue | null>(null);

  useEffect(() => {
    if (isOpen) {
      // Fetch accounts for selector
      api
        .get('/accounts')
        .then((res) => {
          const accs = Array.isArray(res.data) ? res.data : res.data?.data || [];
          setAccounts(accs);
        })
        .catch(() => {
          setAccounts([]);
        });
    }
  }, [isOpen]);

  useEffect(() => {
    if (expense) {
      const spendFlag =
        expense.isCountedAsSpend !== undefined
          ? expense.isCountedAsSpend
          : expense.is_counted_as_spend !== undefined
          ? expense.is_counted_as_spend
          : true;

      // Credits are stored as negative amounts; the form edits the magnitude.
      setForm({
        amount: expense.amount !== undefined ? Math.abs(expense.amount).toString() : '',
        isCredit: (expense.amount ?? 0) < 0,
        isTransfer: !!expense.transferAccountId,
        transferTo: expense.transferAccountId || '',
        category: expense.category || '',
        note: expense.note || '',
        date: toInputDate(expense.date),
        method: expense.method || 'UPI',
        merchant: expense.merchant || '',
        source: expense.source || 'MANUAL',
        accountId: expense.accountId || 'default_bank',
        isCountedAsSpend: spendFlag,
        scope: expense.scope ?? 'personal',
      });
      setCategoryValue(
        expense.categoryId
          ? { categoryId: expense.categoryId, subcategoryId: expense.subcategoryId ?? null }
          : resolveLegacyCategory(expense.category, expense.amount < 0),
      );
    } else {
      setCategoryValue(null);
      setForm({
        amount: '',
        isCredit: false,
        isTransfer: false,
        transferTo: '',
        category: '',
        note: '',
        date: toInputDate(),
        method: 'UPI',
        merchant: '',
        source: 'MANUAL',
        accountId: 'default_bank',
        isCountedAsSpend: true,
        scope: '',
      });
    }
    setErrors({});
  }, [expense, isOpen]);

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!form.amount || isNaN(Number(form.amount)) || Number(form.amount) <= 0)
      errs.amount = 'Valid amount is required';
    if (form.isTransfer) {
      if (!form.transferTo || form.transferTo === form.accountId)
        errs.transferTo = 'Pick a different account to transfer to';
    } else if (!categoryValue) errs.category = 'Category is required';
    if (!form.date) errs.date = 'Date is required';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      // A transfer is always filed as a self transfer (never spend or income).
      const chosen = form.isTransfer
        ? { categoryId: 'transfers', subcategoryId: 'transfers.self' }
        : categoryValue!;
      const parent = categories.byId(chosen.categoryId);
      const sub = categories.byId(chosen.subcategoryId);
      const payload = {
        amount: Number(form.amount),
        isCredit: form.isTransfer ? false : form.isCredit,
        transferAccountId: form.isTransfer ? form.transferTo : undefined,
        category: parent?.name ?? chosen.categoryId,
        categoryId: chosen.categoryId,
        subcategoryId: chosen.subcategoryId ?? undefined,
        subcategory: sub?.name,
        note: form.note || undefined,
        date: new Date(form.date).toISOString(),
        method: form.method,
        merchant: form.merchant || undefined,
        source: form.source,
        accountId: form.accountId || 'default_bank',
        isCountedAsSpend: form.isTransfer ? false : form.isCountedAsSpend,
        is_counted_as_spend: form.isTransfer ? false : form.isCountedAsSpend,
        scope: effectiveScope,
      };

      if (isEdit) {
        await api.patch(`/expenses/${expense!.id}`, payload);
        toast.success('Expense updated!');
      } else {
        await api.post('/expenses', payload);
        toast.success('Expense added!');
      }
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to save expense';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  // Transactions store the id devices use for an account (clientId when it
  // has one), so option values must match that or edits show the wrong account.
  const accountKey = (a: Account) => a.clientId || a.id;
  const selectedAccount = accounts.find((a) => accountKey(a) === form.accountId);
  const ownership = selectedAccount?.ownership ?? 'personal';
  const effectiveScope: 'personal' | 'business' =
    form.scope || (ownership === 'business' ? 'business' : 'personal');
  const showScopeToggle = ownership !== 'personal' || form.scope === 'business';
  const accountOptions = [
    ...(accounts.some((a) => accountKey(a) === 'default_bank')
      ? []
      : [{ value: 'default_bank', label: 'Default Bank Account' }]),
    ...accounts.map((a) => ({
      value: accountKey(a),
      label: `${a.name}${a.accountNumberLast4 ? ` (•••• ${a.accountNumberLast4})` : ''}`,
    })),
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Edit Transaction' : 'Add Transaction'}
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#F4F6FA] p-1" role="radiogroup" aria-label="Transaction type">
          {([
            { kind: 'out', label: 'Money out', active: 'text-[#C0293E]' },
            { kind: 'in', label: 'Money in', active: 'text-[#1A7A4A]' },
            { kind: 'transfer', label: 'Transfer', active: 'text-[#0D1B3E]' },
          ] as const).map((opt) => {
            const current = form.isTransfer ? 'transfer' : form.isCredit ? 'in' : 'out';
            return (
              <button
                key={opt.label}
                type="button"
                role="radio"
                aria-checked={current === opt.kind}
                onClick={() =>
                  setForm({ ...form, isCredit: opt.kind === 'in', isTransfer: opt.kind === 'transfer' })
                }
                className={`rounded-lg py-2 text-sm font-semibold transition-colors ${
                  current === opt.kind ? `bg-white shadow-sm ${opt.active}` : 'text-[#7B8399]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Input
            id="expense-amount"
            label="Amount (₹)"
            type="number"
            min="0"
            step="0.01"
            placeholder="0.00"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            error={errors.amount}
            required
          />
          <Input
            id="expense-merchant"
            label="Merchant (optional)"
            type="text"
            placeholder="e.g. Zomato"
            value={form.merchant}
            onChange={(e) => setForm({ ...form, merchant: e.target.value })}
          />
        </div>

        {!form.isTransfer && (
          <CategoryPicker
            registry={categories}
            value={categoryValue}
            onChange={setCategoryValue}
            error={errors.category}
          />
        )}

        <Select
          id="expense-account"
          label={form.isTransfer ? 'From account' : 'Account / Payment Source'}
          options={accountOptions}
          value={form.accountId}
          onChange={(e) => setForm({ ...form, accountId: e.target.value })}
        />

        {showScopeToggle && (
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#F4F6FA] p-1" role="radiogroup" aria-label="Personal or business">
            {(['personal', 'business'] as const).map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={effectiveScope === value}
                onClick={() => setForm({ ...form, scope: value })}
                className={`rounded-lg py-2 text-sm font-semibold transition-colors ${
                  effectiveScope === value ? 'bg-white shadow-sm text-[#0D1B3E]' : 'text-[#7B8399]'
                }`}
              >
                {value === 'personal' ? 'Personal' : 'Business'}
              </button>
            ))}
          </div>
        )}

        {form.isTransfer && (
          <Select
            id="expense-transfer-to"
            label="To account (e.g. the credit card you paid)"
            options={accountOptions.filter((o) => o.value !== form.accountId)}
            value={form.transferTo}
            onChange={(e) => setForm({ ...form, transferTo: e.target.value })}
            placeholder="Select account"
            error={errors.transferTo}
          />
        )}

        <div className="grid grid-cols-2 gap-3">
          <Select
            id="expense-method"
            label="Payment Method"
            options={methodOptions}
            value={form.method}
            onChange={(e) => setForm({ ...form, method: e.target.value })}
          />
          <Input
            id="expense-date"
            label="Date & Time"
            type="datetime-local"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
            error={errors.date}
            required
          />
        </div>

        <Input
          id="expense-note"
          label="Note (optional)"
          type="text"
          placeholder="Add a note..."
          value={form.note}
          onChange={(e) => setForm({ ...form, note: e.target.value })}
        />

        {/* Count as Spend Toggle */}
        <div className="flex items-center gap-2 pt-1 pb-1">
          <input
            id="expense-count-as-spend"
            type="checkbox"
            checked={form.isCountedAsSpend}
            onChange={(e) => setForm({ ...form, isCountedAsSpend: e.target.checked })}
            className="w-4 h-4 rounded border-[#E4E7EF] text-[#3D7FE8] focus:ring-[#3D7FE8]"
          />
          <label htmlFor="expense-count-as-spend" className="text-xs font-medium text-[#0D1B3E] cursor-pointer">
            Count as spend (include in monthly totals & budget alert calculations)
          </label>
        </div>

        <div className="flex gap-3 pt-2">
          <Button
            type="button"
            variant="ghost"
            fullWidth
            onClick={onClose}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button type="submit" fullWidth loading={loading} id="expense-submit-btn">
            {isEdit ? 'Update' : form.isCredit ? 'Add Income' : 'Add Expense'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
