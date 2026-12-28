'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import Button, { IconButton } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Choice';
import { confirmAction } from '@/components/ui/confirm';
import { AmountInput, Select, Switch } from '@/components/ui/Field';
import { DeleteButton, FormFooter, useErrors } from '@/components/ui/form';
import Modal from '@/components/ui/Modal';
import { Async, RowsSkeleton } from '@/components/ui/States';
import { useFormatINR } from '@/context/HideAmountsContext';
import api, { apiMessage } from '@/lib/api';
import { amountText, parseAmount } from '@/lib/amount';
import { useCategories } from '@/lib/categories';
import { notify } from '@/lib/notify';
import { monthLabel } from '@/lib/review';
import { useGet } from '@/lib/useGet';
import { useSave } from '@/lib/useSave';
import type { BudgetStatus } from '@/types';
import { useBudgetName } from './BudgetRow';

interface SavedLimit {
  category: string;
  limit: number;
  rollover?: boolean;
}

const LIMIT = { such: '15,000' };

/** Changes or removes the limit of one category, where that limit is kept: every month or one month. */
export function LimitModal({ budget, onClose, onSaved }: { budget: BudgetStatus; onClose: () => void; onSaved: () => void }) {
  const formatINR = useFormatINR();
  const { name } = useBudgetName(budget);
  const scope = budget.month ?? 'all';
  const key = budget.categoryId ?? budget.category;
  const had = budget.limit > 0;
  const [initial] = useState(() => (had ? amountText(budget.limit) : ''));
  const [limit, setLimit] = useState(initial);
  const { busy, error, save } = useSave();
  const { errors, check, clear } = useErrors<'limit'>();

  const submit = () => {
    const parsed = parseAmount(limit, LIMIT);
    if (!check({ limit: had && !limit.trim() ? 'Enter a limit, or remove it below' : parsed.error })) return;
    void save(async () => {
      if (limit !== initial) await api.patch(`/budgets/${scope}/${encodeURIComponent(key)}`, { limit: parsed.value });
      notify.success(`${name}: ${formatINR(parsed.value!)} ${scope === 'all' ? 'every month' : `in ${monthLabel(scope)}`}`);
      onSaved();
      onClose();
    });
  };

  const remove = async () => {
    const sure = await confirmAction({
      title: `Remove the ${name} budget?`,
      body: `The limit will be removed${scope === 'all' ? ' from every month' : ` from ${monthLabel(scope)}`}. Your payments stay.`,
      confirmLabel: 'Remove',
      danger: true,
    });
    if (!sure) return;
    try {
      // The server replaces the whole list, so start from what it has now.
      const { data } = await api.get<SavedLimit[]>(`/budgets/${scope}`);
      await api.put(`/budgets/${scope}`, {
        budgets: data.filter((b) => b.category !== key).map(({ category, limit: l, rollover }) => ({ category, limit: l, rollover: !!rollover })),
      });
      notify.success(`${name} budget removed`);
      onSaved();
      onClose();
    } catch (err) {
      notify.error(apiMessage(err, "Couldn't remove the budget."));
    }
  };

  return (
    <Modal
      isOpen
      size="sm"
      title={`${name} limit`}
      onClose={onClose}
      onSubmit={submit}
      error={error}
      busy={busy}
      dirty={limit !== initial}
      footer={<FormFooter id="budget-limit-btn" label="Save" busy={busy} failed={!!error} />}
    >
      <AmountInput
        id="budget-limit"
        label="Monthly limit"
        large
        data-autofocus
        value={limit}
        error={errors.limit}
        hint={`${formatINR(budget.spent)} spent so far${scope === 'all' ? '. Used every month.' : `. Only for ${monthLabel(scope)}.`}`}
        onValue={(v) => {
          setLimit(v);
          clear('limit');
        }}
      />
      {had && <DeleteButton disabled={busy} onClick={() => void remove()}>Remove budget</DeleteButton>}
    </Modal>
  );
}

interface RowDraft {
  id: number;
  category: string;
  limit: string;
  rollover: boolean;
}

const suggested = ['food', 'groceries', 'transport', 'shopping', 'bills', 'entertainment'];
let nextId = 1;
const draft = (category = '', limit = '', rollover = false): RowDraft => ({ id: nextId++, category, limit, rollover });

/**
 * All limits at once. "Every month" is the list the mobile app also uses; one
 * for a single month takes its place in that month only.
 */
export function LimitsModal({ month, onClose, onSaved }: { month: string; onClose: () => void; onSaved: () => void }) {
  const [scope, setScope] = useState<'all' | 'month'>('all');
  const target = scope === 'all' ? 'all' : month;
  const query = useGet<SavedLimit[]>(`/budgets/${target}`);
  const registry = useCategories();
  const [edits, setEdits] = useState<{ target: string; rows: RowDraft[] }>();
  const { busy, error, save } = useSave();
  const { errors, check, clear } = useErrors<string>();

  // Until something is typed, the rows are what the server has.
  const [seed, setSeed] = useState<{ from: unknown; rows: RowDraft[] }>();
  if (query.data && !query.refreshing && seed?.from !== query.data) {
    const saved = Array.isArray(query.data) ? query.data : [];
    setSeed({
      from: query.data,
      rows: saved.length ? saved.map((b) => draft(b.category, amountText(b.limit), !!b.rollover)) : scope === 'all' ? suggested.map((c) => draft(c)) : [],
    });
  }
  const changed = edits?.target === target;
  const rows = changed ? edits.rows : (seed?.rows ?? []);
  const setRows = (next: RowDraft[]) => setEdits({ target, rows: next });
  const update = (id: number, change: Partial<RowDraft>) => {
    setRows(rows.map((r) => (r.id === id ? { ...r, ...change } : r)));
    clear(`${id}-category`, `${id}-limit`);
  };
  const nameOf = (id: string) => registry.byId(id)?.name ?? id;
  const options = registry.parents('expense').map((p) => ({ value: p.id, label: p.name }));

  const changeScope = async (next: 'all' | 'month') => {
    if (next === scope) return;
    if (changed) {
      const sure = await confirmAction({
        title: 'Discard changes?',
        body: 'The limits you changed here have not been saved.',
        confirmLabel: 'Discard',
        cancelLabel: 'Keep editing',
        danger: true,
      });
      if (!sure) return;
      setEdits(undefined);
    }
    setScope(next);
  };

  const submit = () => {
    // Without the saved list, saving would replace it with whatever is here.
    if (!query.data || query.refreshing || query.loading) return;
    // A suggested category nobody filled in is not a mistake.
    const used = rows.filter((r) => r.limit.trim() || (r.category && !(seed?.rows.some((s) => s.id === r.id && !s.limit)) ));
    const problems: Record<string, string | undefined> = {};
    const seen = new Set<string>();
    for (const r of used) {
      if (!r.category) problems[`${r.id}-category`] = 'Choose a category';
      else if (seen.has(r.category)) problems[`${r.id}-category`] = `${nameOf(r.category)} already has a limit`;
      seen.add(r.category);
      problems[`${r.id}-limit`] = parseAmount(r.limit, { ...LIMIT, allowZero: true }).error;
    }
    if (!check(problems)) return;
    void save(async () => {
      if (changed) {
        await api.put(`/budgets/${target}`, {
          budgets: used.map((r) => ({ category: r.category, limit: parseAmount(r.limit, { allowZero: true }).value, rollover: r.rollover })),
        });
      }
      notify.success('Budgets saved');
      onSaved();
      onClose();
    });
  };

  return (
    <Modal
      isOpen
      title="Set limits"
      onClose={onClose}
      onSubmit={submit}
      error={error}
      busy={busy}
      dirty={changed}
      footer={query.data && !query.refreshing ? <FormFooter id="budget-save-btn" label="Save" busy={busy} failed={!!error} /> : undefined}
    >
      <Segmented
        label="Used in"
        options={[
          { value: 'all', label: 'Every month' },
          { value: 'month', label: `Only ${monthLabel(month)}` },
        ]}
        value={scope}
        onChange={(v) => void changeScope(v)}
      />
      <p className="mb-3 mt-2 text-caption text-text-secondary">
        {scope === 'all' ? 'Also used by the mobile app.' : `Takes the place of your usual limits in ${monthLabel(month)}.`}
      </p>
      <Async query={query} what="your limits" skeleton={<RowsSkeleton rows={4} />}>
        {() => (
          <>
            <ul className="space-y-4">
              {rows.map((r) => {
                const name = r.category ? nameOf(r.category) : 'this row';
                const list = r.category && !options.some((o) => o.value === r.category) ? [...options, { value: r.category, label: nameOf(r.category) }] : options;
                return (
                  <li key={r.id} className="border-b border-border-light pb-2 last:border-b-0">
                    <div className="flex items-start gap-2">
                      <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,7.5rem)] gap-2">
                        <Select
                          id={`budget-category-${r.id}`}
                          label="Category"
                          placeholder="Choose"
                          options={list}
                          value={r.category}
                          error={errors[`${r.id}-category`]}
                          onChange={(e) => update(r.id, { category: e.target.value })}
                        />
                        <AmountInput
                          id={`budget-limit-${r.id}`}
                          label="Limit"
                          value={r.limit}
                          error={errors[`${r.id}-limit`]}
                          onValue={(limit) => update(r.id, { limit })}
                        />
                      </div>
                      <IconButton label={`Remove ${name}`} className="mt-7 pointer-coarse:mt-7" onClick={() => setRows(rows.filter((x) => x.id !== r.id))}>
                        <Trash2 size={16} aria-hidden />
                      </IconButton>
                    </div>
                    <Switch id={`budget-rollover-${r.id}`} label="Carry over what is left" checked={r.rollover} onChange={(rollover) => update(r.id, { rollover })} />
                  </li>
                );
              })}
            </ul>
            {rows.length === 0 && <p className="py-3 text-text-secondary">No limits here. Your usual limits are used.</p>}
            <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={() => setRows([...rows, draft()])}>
              <Plus size={16} aria-hidden />
              Add category
            </Button>
          </>
        )}
      </Async>
    </Modal>
  );
}
