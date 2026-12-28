'use client';

import { ChevronDown, Plus, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import CategoryPicker from '@/components/categories/CategoryPicker';
import Button, { IconButton } from '@/components/ui/Button';
import { Chip, Segmented } from '@/components/ui/Choice';
import { AmountInput, Input, Select, Switch } from '@/components/ui/Field';
import { DeleteButton, FormFooter, MoreDetails, Pair, useErrors } from '@/components/ui/form';
import Modal from '@/components/ui/Modal';
import { useFormatINR } from '@/context/HideAmountsContext';
import api from '@/lib/api';
import { useCategories } from '@/lib/categories';
import { loadRules, sameMerchant, type MerchantRule } from '@/lib/merchantRules';
import { notify } from '@/lib/notify';
import {
  changedFields, checkForm, defaultAccount, hasTds, scopeOf, splitGap, startForm, toPayload,
  type FormErrors, type FormKind, type TransactionForm,
} from '@/lib/transactionForm';
import { accountKey, accountName, categoryLabel, findAccount, methods, recentCategories, sameCategory, type CategoryValue } from '@/lib/transactions';
import { SAVE_FAILED, useCreateOnce, useSave } from '@/lib/useSave';
import type { Expense } from '@/types';
import { useAccounts, useHistory } from './useTransactions';

const spreads = [
  { value: '1', label: 'This month only' },
  { value: '3', label: '3 months' },
  { value: '6', label: '6 months' },
  { value: '12', label: '12 months' },
];

const kinds = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
  { value: 'transfer', label: 'Transfer' },
] as const;

const withCurrent = (options: { value: string; label: string }[], value: string, label = value) =>
  options.some((o) => o.value === value) ? options : [...options, { value, label }];

export default function TransactionModal({
  transaction, onClose, onSaved, onDelete,
}: {
  /** null adds a new one. */
  transaction: Expense | null;
  onClose: () => void;
  onSaved: () => void;
  onDelete?: () => void;
}) {
  const formatINR = useFormatINR();
  const categories = useCategories();
  const { accounts } = useAccounts();
  const history = useHistory();
  const { busy, error, save } = useSave();
  const createOnce = useCreateOnce();
  const { errors, check, clear } = useErrors<keyof FormErrors>();
  const [initial] = useState(() => startForm(transaction, categories));
  const [form, setForm] = useState<TransactionForm>(initial);
  const [touched, setTouched] = useState(false);
  const [rules, setRules] = useState<MerchantRule[]>([]);
  // Which category is being picked: the main one, or a part of the split.
  const [picking, setPicking] = useState<'main' | number | null>(null);
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    let active = true;
    loadRules()
      .then((r) => active && setRules(r))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Until the user picks one, a new transaction uses the account used last.
  const f = form.accountId ? form : { ...form, accountId: defaultAccount(accounts, history) };
  const set = (change: Partial<TransactionForm>) => {
    setTouched(true);
    setForm((s) => ({ ...s, ...change }));
  };

  const kind = f.kind === 'income' ? 'income' : 'expense';
  const transfer = f.kind === 'transfer';
  const recent = useMemo(() => recentCategories(history, categories, kind, 4), [history, categories, kind]);

  const suggestion = useMemo((): { value: CategoryValue; text: string } | null => {
    if (f.category || transfer || !f.merchant.trim()) return null;
    const usable = (v: CategoryValue) => categories.byId(v.categoryId)?.kind === kind;
    const rule = rules.find((r) => sameMerchant(r.merchant, f.merchant));
    const byRule = rule && { categoryId: rule.categoryId, subcategoryId: rule.subcategoryId || null };
    if (rule && byRule && usable(byRule)) return { value: byRule, text: `From your rule for ${rule.merchant}` };
    const last = history.find((t) => sameMerchant(t.merchant, f.merchant) && t.categoryId && !t.transferAccountId);
    const byLast = last && { categoryId: last.categoryId!, subcategoryId: last.subcategoryId ?? null };
    return byLast && usable(byLast) ? { value: byLast, text: 'Suggested' } : null;
  }, [f.category, f.merchant, transfer, kind, rules, history, categories]);

  const category = f.category ?? suggestion?.value ?? null;
  const chips = useMemo(() => {
    const first = categories.parents(kind).slice(0, 4).map((c) => ({ categoryId: c.id, subcategoryId: null }));
    const all = [...recent, ...first].filter((c, i, list) => list.findIndex((o) => sameCategory(o, c)) === i).slice(0, 4);
    return category && !all.some((c) => sameCategory(c, category)) ? [category, ...all.slice(0, 3)] : all;
  }, [recent, category, categories, kind]);

  const merchants = useMemo(() => {
    const text = f.merchant.trim().toLowerCase();
    if (!typing || !text) return [];
    const names = [...new Map(history.filter((t) => t.merchant?.trim()).map((t) => [t.merchant!.trim().toLowerCase(), t.merchant!.trim()])).values()];
    return names.filter((n) => n.toLowerCase().includes(text) && n.toLowerCase() !== text).slice(0, 4);
  }, [history, f.merchant, typing]);

  const accountOptions = accounts.map((a) => ({ value: accountKey(a), label: `${a.name}${a.accountNumberLast4 ? ` •••• ${a.accountNumberLast4}` : ''}` }));
  const chosenAccount = findAccount(accounts, f.accountId);
  const fromValue = chosenAccount ? accountKey(chosenAccount) : f.accountId;
  const fromOptions = withCurrent(accountOptions, fromValue, accountName(accounts, f.accountId));
  const toAccount = findAccount(accounts, f.transferTo);
  const toValue = toAccount ? accountKey(toAccount) : f.transferTo;
  const toOptions = accountOptions.filter((o) => o.value !== fromValue);

  const ownership = chosenAccount?.ownership ?? 'personal';
  const scopeChoice = (
    <div>
      <p className="mb-1.5 text-meta font-medium text-text-secondary">For</p>
      <Segmented
        label="For"
        options={[
          { value: 'personal', label: 'Personal' },
          { value: 'business', label: 'Business' },
        ]}
        value={scopeOf(f, accounts)}
        onChange={(scope) => set({ scope })}
      />
    </div>
  );

  const changeKind = (next: FormKind) => {
    const nextKind = next === 'income' ? 'income' : 'expense';
    const fits = (v: CategoryValue | null) => !v || categories.byId(v.categoryId)?.kind === nextKind;
    set({
      kind: next,
      // Kept while on Transfer, so that going back loses nothing.
      ...(next !== 'transfer' && { category: fits(f.category) ? f.category : null, splits: f.splits.every((l) => fits(l.category)) ? f.splits : [] }),
    });
    clear('transferTo', 'splits', 'tds');
  };

  const submit = () => {
    if (!check(checkForm(f, accounts))) return;
    const payload = toPayload(f, categories, accounts, suggestion?.value);
    void save(async () => {
      if (transaction) {
        const change = changedFields(toPayload(initial, categories, accounts), payload);
        // Saving is also how a captured transaction is confirmed.
        if (Object.keys(change).length || transaction.needsReview) await api.patch(`/expenses/${transaction.id}`, { ...change, needsReview: false });
        notify.success('Transaction saved');
      } else {
        await createOnce<Expense>('/expenses', { ...payload, source: 'MANUAL' }, (saved) => api.patch(`/expenses/${saved.id}`, payload));
        const sum = formatINR(payload.amount);
        notify.success(
          transfer
            ? `${sum} moved to ${accountName(accounts, f.transferTo)}`
            : `${sum} ${kind === 'income' ? 'received' : 'spent'}, added to ${f.splits.length ? `${f.splits.length} categories` : categoryLabel(payload as CategoryValue, categories)}`,
        );
      }
      onSaved();
      onClose();
    }, SAVE_FAILED);
  };

  const gap = splitGap(f);
  const setSplit = (i: number, change: Partial<TransactionForm['splits'][number]>) => {
    set({ splits: f.splits.map((l, n) => (n === i ? { ...l, ...change } : l)) });
    clear('splits');
  };
  const tds = hasTds(f, accounts);
  const moreSet =
    !!transaction &&
    (!!f.note || f.splits.length > 0 || f.method !== 'UPI' || f.spreadMonths !== '1' || !!f.tds || !f.counted || (f.scope === 'business' && ownership === 'personal') || (transfer && !!f.merchant));

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={transaction ? 'Edit transaction' : 'Add transaction'}
      onSubmit={submit}
      error={error}
      busy={busy}
      dirty={touched}
      footer={<FormFooter id="expense-submit-btn" label={transaction ? 'Save changes' : 'Save'} busy={busy} failed={!!error} />}
    >
      <div className="space-y-3.5">
        <Segmented label="Kind" options={kinds} value={f.kind} onChange={changeKind} />
        <AmountInput
          id="expense-amount"
          label="Amount"
          large
          data-autofocus
          value={f.amount}
          error={errors.amount}
          onValue={(amount) => {
            set({ amount });
            clear('amount', 'splits');
          }}
        />

        {!transfer &&
          (f.splits.length > 0 ? (
            <div role="group" aria-label="Parts of the split" data-invalid={errors.splits ? '' : undefined}>
              <p className="mb-1.5 text-meta font-medium text-text-secondary">Split in {f.splits.length}</p>
              <ul className="space-y-2">
                {f.splits.map((line, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <button
                      type="button"
                      aria-label={`Category of part ${i + 1}: ${line.category ? categoryLabel(line.category, categories) : 'choose'}`}
                      onClick={() => setPicking(i)}
                      className="field flex! min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span className={`min-w-0 flex-1 truncate ${line.category ? '' : 'text-text-secondary'}`}>
                        {line.category ? categoryLabel(line.category, categories) : 'Category'}
                      </span>
                      <ChevronDown size={16} aria-hidden className="text-text-secondary" />
                    </button>
                    <AmountInput className="w-28 shrink-0" label={`Amount of part ${i + 1}`} hideLabel value={line.amount} onValue={(amount) => setSplit(i, { amount })} />
                    <IconButton
                      label={`Remove part ${i + 1}`}
                      className="mt-1"
                      onClick={() => {
                        const left = f.splits.filter((_, n) => n !== i);
                        // One part is no split: it becomes the category.
                        set(left.length > 1 ? { splits: left } : { splits: [], category: left[0]?.category ?? f.category });
                        clear('splits');
                      }}
                    >
                      <X size={16} aria-hidden />
                    </IconButton>
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <Button type="button" variant="text" size="sm" className="-ml-3" onClick={() => set({ splits: [...f.splits, { category: null, amount: '' }] })}>
                  <Plus size={16} aria-hidden /> Add a part
                </Button>
                <p role="status" className={`text-meta ${gap === 0 ? 'text-text-secondary' : 'text-expense-red'}`}>
                  {gap === 0 ? 'Adds up' : `${formatINR(Math.abs(gap))} ${gap > 0 ? 'left' : 'too much'}`}
                </p>
              </div>
              {errors.splits && (
                <p role="alert" className="mt-1 text-caption text-expense-red">
                  {errors.splits}
                </p>
              )}
            </div>
          ) : (
            <div role="group" aria-label="Category">
              <p className="mb-1.5 text-meta font-medium text-text-secondary">Category</p>
              <div className="flex flex-wrap gap-2 pointer-coarse:gap-y-3">
                {chips.map((c) => {
                  const on = sameCategory(c, category);
                  return (
                    <Chip key={c.subcategoryId ?? c.categoryId} on={on} onCard className="max-w-full" onClick={() => set({ category: on && f.category ? null : c })}>
                      <span className="truncate">{categoryLabel(c, categories)}</span>
                    </Chip>
                  );
                })}
                <Chip on={false} aria-pressed={undefined} aria-haspopup="dialog" onCard onClick={() => setPicking('main')} id="expense-category-all">
                  All <ChevronDown size={14} aria-hidden />
                </Chip>
              </div>
              <p className="mt-1.5 text-caption text-text-secondary" role="status">
                {suggestion ? suggestion.text : category ? '' : 'Saved as Other if you don’t choose one.'}
              </p>
            </div>
          ))}

        {!transfer && (
          <MerchantField
            value={f.merchant}
            onChange={(merchant) => {
              setTyping(true);
              set({ merchant });
            }}
            matches={merchants}
            onPick={(merchant) => {
              setTyping(false);
              set({ merchant });
            }}
          />
        )}

        <Pair wide={!transfer}>
          <Select
            id="expense-account"
            label={transfer ? 'From' : 'Account'}
            options={fromOptions}
            value={fromValue}
            onChange={(e) => {
              set({ accountId: e.target.value });
              clear('transferTo');
            }}
          />
          {transfer ? (
            toOptions.length === 0 ? null : (
              <Select
                id="expense-transfer-to"
                label="To"
                placeholder="Choose an account"
                options={toOptions}
                value={toOptions.some((o) => o.value === toValue) ? toValue : ''}
                error={errors.transferTo}
                onChange={(e) => {
                  set({ transferTo: e.target.value });
                  clear('transferTo');
                }}
              />
            )
          ) : (
            <DateField value={f.date} error={errors.date} onChange={(date) => { set({ date }); clear('date'); }} />
          )}
        </Pair>
        {transfer && toOptions.length === 0 && (
          <p className="rounded-field bg-input-fill px-3 py-2 text-meta" data-invalid={errors.transferTo ? '' : undefined}>
            Add another account to record a transfer.{' '}
            <Link href="/accounts" className="tap font-medium text-link hover:underline">
              Go to Accounts
            </Link>
          </p>
        )}
        {transfer && <DateField value={f.date} error={errors.date} onChange={(date) => { set({ date }); clear('date'); }} />}

        {!transfer && ownership !== 'personal' && scopeChoice}

        <MoreDetails open={moreSet} hasError={!!errors.tds}>
          {!transfer && ownership === 'personal' && scopeChoice}
          {f.kind === 'expense' && f.splits.length === 0 && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => set({ splits: [{ category, amount: f.amount }, { category: null, amount: '' }] })}
            >
              Split across categories
            </Button>
          )}
          <Pair>
            <Select id="expense-method" label="Method" options={withCurrent(methods, f.method)} value={f.method} onChange={(e) => set({ method: e.target.value })} />
            {f.kind === 'expense' && (
              <Select
                id="expense-spread"
                label="Count in budgets over"
                options={withCurrent(spreads, f.spreadMonths, `${f.spreadMonths} months`)}
                value={f.spreadMonths}
                onChange={(e) => set({ spreadMonths: e.target.value })}
              />
            )}
          </Pair>
          {tds && (
            <AmountInput
              id="expense-tds"
              label="TDS deducted by the client"
              optional
              value={f.tds}
              error={errors.tds}
              onValue={(value) => {
                set({ tds: value });
                clear('tds');
              }}
            />
          )}
          {transfer && <Input id="expense-merchant" label="Merchant" optional autoComplete="off" value={f.merchant} onChange={(e) => set({ merchant: e.target.value })} />}
          <Input id="expense-note" label="Note" optional maxLength={200} value={f.note} onChange={(e) => set({ note: e.target.value })} />
          {!transfer && (
            <Switch
              id="expense-count-as-spend"
              label={kind === 'income' ? 'Count as income' : 'Count as spending'}
              checked={f.counted}
              onChange={(counted) => set({ counted })}
            />
          )}
        </MoreDetails>

        {transaction && onDelete && (
          <DeleteButton disabled={busy} onClick={onDelete}>
            Delete transaction
          </DeleteButton>
        )}
      </div>

      {picking !== null && (
        <CategoryPicker
          registry={categories}
          kind={kind}
          value={picking === 'main' ? category : (f.splits[picking]?.category ?? null)}
          recent={recent}
          onClose={() => setPicking(null)}
          onPick={(value) => {
            if (picking === 'main') set({ category: value });
            else setSplit(picking, { category: value });
            setPicking(null);
          }}
        />
      )}
    </Modal>
  );
}

const DateField = ({ value, error, onChange }: { value: string; error?: string; onChange: (value: string) => void }) => (
  <Input id="expense-date" type="datetime-local" label="Date and time" value={value} error={error} onChange={(e) => onChange(e.target.value)} />
);

/** A plain field; past merchants that match appear under it as buttons. */
function MerchantField({ value, onChange, matches, onPick }: { value: string; onChange: (v: string) => void; matches: string[]; onPick: (v: string) => void }) {
  return (
    <div>
      <Input id="expense-merchant" label="Merchant" optional autoComplete="off" autoCapitalize="words" value={value} onChange={(e) => onChange(e.target.value)} />
      <div role="status" className="sr-only">
        {matches.length > 0 && `${matches.length} past merchant${matches.length === 1 ? '' : 's'} match`}
      </div>
      {matches.length > 0 && (
        <div role="group" aria-label="Past merchants" className="mt-2 flex flex-wrap gap-2 pointer-coarse:gap-y-3">
          {matches.map((m) => (
            <Chip key={m} on={false} aria-pressed={undefined} onCard className="max-w-full" onClick={() => onPick(m)}>
              <span className="truncate">{m}</span>
            </Chip>
          ))}
        </div>
      )}
    </div>
  );
}
