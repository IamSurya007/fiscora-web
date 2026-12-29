'use client';

import { ArrowLeftRight, Check, ChevronDown, Pencil, Receipt, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import CategoryIcon from '@/components/categories/CategoryIcon';
import CategoryPicker from '@/components/categories/CategoryPicker';
import PageHeader, { AddButton } from '@/components/layout/PageHeader';
import { changeCategory, saveEach } from '@/components/transactions/changes';
import TransactionDetails from '@/components/transactions/TransactionDetails';
import TransactionModal from '@/components/transactions/TransactionModal';
import { useAccounts, useHistory, useTransactions, type Filters } from '@/components/transactions/useTransactions';
import Amount, { HeroAmount, useSpokenAmount } from '@/components/ui/Amount';
import Button from '@/components/ui/Button';
import { RowIcon, Stat, Stats } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Choice';
import { confirmAction } from '@/components/ui/confirm';
import { FilterSelect, SearchField } from '@/components/ui/Field';
import Menu from '@/components/ui/Menu';
import MonthStepper from '@/components/ui/MonthStepper';
import { Async, EmptyState, RowsSkeleton, StatsSkeleton } from '@/components/ui/States';
import api, { apiMessage } from '@/lib/api';
import { useHideAmounts } from '@/context/HideAmountsContext';
import { sumAmounts } from '@/lib/amount';
import { useCategories, type CategoryRegistry } from '@/lib/categories';
import { dayHeader, istDate, istMonth, shortDay } from '@/lib/dates';
import { notify } from '@/lib/notify';
import { removeItem } from '@/lib/remove';
import {
  accountName, amountClass, recentCategories, sameCategory, spokenTransaction, transactionCategory, transactionKind, transactionTag, transactionTitle,
  type CategoryValue,
} from '@/lib/transactions';
import { useGet, useMedia } from '@/lib/useGet';
import type { Account, Expense, ExpenseSummary } from '@/types';

const sourceOptions = [
  { value: '', label: 'All sources' },
  { value: 'MANUAL', label: 'Added by hand' },
  { value: 'SMS', label: 'Bank SMS' },
  { value: 'OCR', label: 'Receipt' },
];

interface Actions {
  open: (t: Expense) => void;
  edit: (t: Expense) => void;
  approve: (t: Expense) => void;
  remove: (t: Expense) => void;
  move: (t: Expense, value: CategoryValue) => void;
}

export default function TransactionsView({ start }: { start: { month: string; category: string } }) {
  const [filters, setFilters] = useState<Filters>(() => ({
    category: start.category, source: '', month: start.month || istMonth(), q: '', needsReview: false,
  }));
  const [query, setQuery] = useState('');
  // A request per pause, not per letter.
  useEffect(() => {
    const t = setTimeout(() => setFilters((f) => (f.q === query ? f : { ...f, q: query })), query ? 300 : 0);
    return () => clearTimeout(t);
  }, [query]);

  const categories = useCategories();
  const { accounts, loaded } = useAccounts();
  const history = useHistory();
  const list = useTransactions(filters);
  const searching = !!filters.q.trim();
  const summary = useGet<ExpenseSummary>(searching ? null : '/expenses/summary', { month: filters.month });

  const [openId, setOpenId] = useState<string | null>(null);
  // undefined: closed, null: a new one.
  const [editing, setEditing] = useState<Expense | null | undefined>();
  const [picking, setPicking] = useState<Expense | null>(null);
  const [approving, setApproving] = useState(false);
  const [kept, setKept] = useState<Expense | null>(null);
  const cards = !useMedia('(min-width: 768px)');

  // The open one stays open when a change means it no longer matches the filters.
  const opened = openId === null ? null : (list.rows.find((t) => t.id === openId) ?? (kept?.id === openId ? kept : null));

  const show = (t: Expense) => {
    setKept(t);
    list.patch(t.id, filters.needsReview && !t.needsReview ? null : t);
  };
  const reloadAll = () => {
    list.reload();
    summary.reload();
  };
  const recentFor = (t: Expense, max: number) => recentCategories(history, categories, t.amount < 0 ? 'income' : 'expense', max);

  const actions: Actions = {
    open: (t) => {
      setKept(t);
      setOpenId(t.id);
    },
    edit: (t) => {
      setOpenId(null);
      setEditing(t);
    },
    move: (t, value) => void changeCategory(t, value, categories, (next) => { show(next); summary.reload(); }),
    approve: async (t) => {
      try {
        const { data } = await api.patch<Expense>(`/expenses/${t.id}`, { needsReview: false });
        show(data);
        notify.success('Transaction approved');
      } catch (err) {
        notify.error(apiMessage(err, "Couldn't approve the transaction."));
      }
    },
    remove: async (t) => {
      const gone = await removeItem({
        url: `/expenses/${t.id}`,
        title: `Delete ${transactionTitle(t, categories, accounts)}?`,
        body: "This transaction will be removed from your totals. This can't be undone.",
        done: 'Transaction deleted',
        failed: "Couldn't delete the transaction.",
      });
      if (!gone) return;
      setOpenId(null);
      setEditing(undefined);
      list.patch(t.id, null);
      summary.reload();
    },
  };

  const waiting = filters.needsReview ? list.rows.filter((t) => t.needsReview) : [];
  const approveAll = async () => {
    const n = waiting.length;
    const what = n === 1 ? '1 transaction' : `${n} transactions`;
    const sure = await confirmAction({
      title: `Approve ${what}?`,
      body: `This marks ${n === 1 ? 'it' : `all ${n} shown here`} as right. You can still change them later.`,
      confirmLabel: 'Approve',
    });
    if (!sure) return;
    setApproving(true);
    const { done, failed } = await saveEach(waiting.map((t) => t.id), (id) => api.patch(`/expenses/${id}`, { needsReview: false }));
    setApproving(false);
    if (failed) notify.error(`${done.length} of ${n} approved. ${failed} could not be saved. Try again.`);
    else notify.success(`${what} approved`);
    if (done.length) list.reload();
  };

  const categoryOptions = [
    { value: '', label: 'All categories' },
    ...categories.parents().flatMap((p) => [
      { value: p.id, label: p.name },
      ...categories.childrenOf(p.id).map((s) => ({ value: s.id, label: `   ${s.name}` })),
    ]),
  ];
  const filtered = !!filters.category || !!filters.source || filters.needsReview || searching;
  const clearFilters = () => {
    setQuery('');
    setFilters((f) => ({ ...f, category: '', source: '', q: '', needsReview: false }));
  };

  return (
    <>
      <PageHeader
        title="Transactions"
        action={
          waiting.length > 0 ? (
            <Button type="button" onClick={() => void approveAll()} loading={approving} id="approve-all-btn">
              Approve all
            </Button>
          ) : (
            <AddButton id="add-expense-btn" label="Add transaction" onClick={() => setEditing(null)} />
          )
        }
      />

      <div className="mb-3 flex flex-col gap-3 md:mb-4 md:flex-row md:items-center">
        <SearchField
          id="expense-filter-search"
          label="Search transactions"
          placeholder="Merchant, note or amount"
          value={query}
          onChange={setQuery}
          className="md:max-w-80 md:flex-1"
        />
        <div className="flex min-w-0 flex-wrap gap-2 pointer-coarse:gap-y-3">
          <FilterSelect
            id="expense-filter-category"
            label="Category"
            options={categoryOptions}
            value={filters.category}
            onChange={(category) => setFilters((f) => ({ ...f, category }))}
          />
          <FilterSelect
            id="expense-filter-source"
            label="Source"
            options={sourceOptions}
            value={filters.source}
            onChange={(source) => setFilters((f) => ({ ...f, source }))}
          />
          <Chip on={filters.needsReview} id="expense-filter-review" onClick={() => setFilters((f) => ({ ...f, needsReview: !f.needsReview }))}>
            To review
          </Chip>
        </div>
      </div>

      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1 space-y-3 md:space-y-4">
          {searching ? (
            <p className="px-1 text-text-secondary" role="status">
              Results for &quot;{filters.q.trim()}&quot; in all months
            </p>
          ) : (
            <section aria-label="Month" className="card p-4">
              <div className="-ml-2 -mt-2 mb-1">
                <MonthStepper id="expense-filter-month" month={filters.month} onChange={(month) => setFilters((f) => ({ ...f, month }))} />
              </div>
              <Async query={summary} what="the totals for this month" skeleton={<StatsSkeleton />}>
                {({ totalExpenses, totalIncome = 0 }) => {
                  const left = totalIncome - totalExpenses;
                  return (
                    <>
                      <p className="text-caption text-text-secondary">Spent</p>
                      <HeroAmount value={totalExpenses} />
                      <Stats className="mt-3">
                        <Stat label="Income"><Amount value={totalIncome} /></Stat>
                        <Stat label={left < 0 ? 'Over income by' : 'Left'}><Amount value={Math.abs(left)} /></Stat>
                      </Stats>
                    </>
                  );
                }}
              </Async>
            </section>
          )}

          <Async query={list.query} what="your transactions" skeleton={<div className="card py-2"><RowsSkeleton rows={8} /></div>}>
            {() =>
              list.rows.length === 0 && !list.hasMore ? (
                <div className="card">
                  <EmptyState
                    icon={Receipt}
                    action={
                      filtered ? (
                        <Button type="button" size="sm" variant="secondary" onClick={clearFilters}>Clear filters</Button>
                      ) : (
                        <Button type="button" size="sm" variant="secondary" onClick={() => setEditing(null)}>Add transaction</Button>
                      )
                    }
                  >
                    {filters.needsReview && !searching ? 'Nothing left to review.' : filtered ? 'No transactions match.' : 'Nothing recorded this month yet.'}
                  </EmptyState>
                </div>
              ) : (
                <div>
                  {cards ? (
                    <Days rows={list.rows} accounts={accounts} loaded={loaded} categories={categories} actions={actions} />
                  ) : (
                    <Table rows={list.rows} accounts={accounts} loaded={loaded} categories={categories} actions={actions} recentFor={recentFor} onPickAll={setPicking} openId={openId} />
                  )}
                  {list.hasMore && (
                    <div className="mt-4 flex justify-center">
                      <Button type="button" variant="secondary" loading={list.loadingMore} onClick={() => void list.loadMore()} id="load-more-btn">
                        Show more
                      </Button>
                    </div>
                  )}
                </div>
              )
            }
          </Async>
        </div>

        {opened && (
          <TransactionDetails
            key={opened.id}
            transaction={opened}
            accounts={accounts}
            accountsLoaded={loaded}
            categories={categories}
            recent={recentFor(opened, 4)}
            onChange={show}
            onChanged={(others) => {
              summary.reload();
              if (others) list.reload();
            }}
            onEdit={() => actions.edit(opened)}
            onDelete={() => actions.remove(opened)}
            onClose={() => setOpenId(null)}
          />
        )}
      </div>

      {editing !== undefined && (
        <TransactionModal
          transaction={editing}
          onClose={() => setEditing(undefined)}
          onSaved={reloadAll}
          onDelete={editing ? () => actions.remove(editing) : undefined}
        />
      )}
      {picking && (
        <CategoryPicker
          registry={categories}
          kind={picking.amount < 0 ? 'income' : 'expense'}
          value={{ categoryId: picking.categoryId ?? '', subcategoryId: picking.subcategoryId ?? null }}
          recent={recentFor(picking, 4)}
          onClose={() => setPicking(null)}
          onPick={(value) => {
            actions.move(picking, value);
            setPicking(null);
          }}
        />
      )}
    </>
  );
}

interface ListProps {
  rows: Expense[];
  accounts: Account[];
  /** Whether `accounts` has arrived. */
  loaded: boolean;
  categories: CategoryRegistry;
  actions: Actions;
}

function Tag({ t }: { t: Expense }) {
  const tag = transactionTag(t);
  return tag && <span className={`text-caption ${tag.review ? 'font-medium text-warning-text' : 'text-text-secondary'}`}>{tag.text}</span>;
}

function Icon({ t, categories }: { t: Expense; categories: CategoryRegistry }) {
  if (t.transferAccountId) {
    return (
      <RowIcon>
        <ArrowLeftRight size={18} />
      </RowIcon>
    );
  }
  const { parent, sub } = categories.resolve(t);
  return <CategoryIcon category={sub ?? parent} size={36} />;
}

/** Phones: one card per day, with the day's spending beside the date. */
function Days({ rows, accounts, loaded, categories, actions }: ListProps) {
  const spoken = useSpokenAmount();
  const byDay = new Map<string, Expense[]>();
  for (const t of rows) byDay.set(istDate(t.date), [...(byDay.get(istDate(t.date)) ?? []), t]);
  return (
    <div className="space-y-3" id="expenses-table">
      {[...byDay].map(([day, items]) => {
        const spent = sumAmounts(items.filter((t) => transactionKind(t) === 'spend' && t.scope !== 'business').map((t) => t.amount));
        return (
          <section key={day} aria-label={dayHeader(day)}>
            <div className="flex items-center justify-between px-1 pb-1.5 text-caption text-text-secondary">
              <h2 className="font-medium">{dayHeader(day)}</h2>
              {spent > 0 && <Amount value={spent} />}
            </div>
            <ul className="card rows">
              {items.map((t) => {
                const title = transactionTitle(t, categories, accounts, loaded);
                const category = transactionCategory(t, categories);
                const kind = transactionKind(t);
                const account = accountName(accounts, t.accountId, loaded);
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => actions.open(t)}
                      aria-label={spokenTransaction(title, category, t, spoken(Math.abs(t.amount)), t.transferAccountId ? undefined : account)}
                      className="flex min-h-15 w-full items-center gap-3 rounded-card px-4 py-2 text-left hover:bg-row-hover focus-visible:-outline-offset-2"
                    >
                      <Icon t={t} categories={categories} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-stat font-medium!">{title}</span>
                        <span className="block truncate text-caption text-text-secondary">{t.transferAccountId ? 'Transfer' : `${category} · ${account}`}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <Amount value={Math.abs(t.amount)} plus={kind === 'income'} className={`block text-stat font-medium! ${amountClass[kind]}`} />
                        <Tag t={t} />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function Table({
  rows, accounts, loaded, categories, actions, recentFor, onPickAll, openId,
}: ListProps & { recentFor: (t: Expense, max: number) => CategoryValue[]; onPickAll: (t: Expense) => void; openId: string | null }) {
  // The panel beside the table has the category too, and the names need the room.
  const besidePanel = openId === null ? '' : 'xl:hidden';
  const spoken = useSpokenAmount();
  const { hidden } = useHideAmounts();
  return (
    <div className="card overflow-hidden">
      <table className="w-full table-fixed" id="expenses-table">
        <thead>
          <tr className="text-left text-caption text-text-secondary [&>th]:px-2 [&>th]:py-2.5 [&>th]:font-medium">
            <th scope="col" className="pl-4!">Merchant</th>
            <th scope="col" className={`w-[24%] ${besidePanel}`}>Category</th>
            <th scope="col" className="w-26">Status</th>
            <th scope="col" className="w-20">Date</th>
            <th scope="col" className="w-28 text-right">Amount</th>
            <th scope="col" className="w-12"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => {
            const title = transactionTitle(t, categories, accounts, loaded);
            const category = transactionCategory(t, categories);
            const kind = transactionKind(t);
            const plain = !!t.transferAccountId || (t.splits?.length ?? 0) > 1;
            const { parent, sub } = categories.resolve(t);
            const current = { categoryId: parent.id, subcategoryId: sub?.id ?? null };
            const note = t.note && t.note !== title ? t.note : '';
            return (
              <tr
                key={t.id}
                onClick={() => actions.open(t)}
                className={`h-15 cursor-pointer border-t border-border-light transition-colors duration-[120ms] hover:bg-row-hover [&>td]:px-2 ${openId === t.id ? 'bg-active-nav hover:bg-active-nav' : ''}`}
              >
                <td className="pl-4!">
                  <button
                    type="button"
                    // The row around it opens the same details for the mouse.
                    onClick={(e) => {
                      e.stopPropagation();
                      actions.open(t);
                    }}
                    aria-label={spokenTransaction(title, category, t, spoken(Math.abs(t.amount)), t.transferAccountId ? undefined : accountName(accounts, t.accountId, loaded))}
                    className="flex w-full min-w-0 items-center gap-3 rounded-field text-left"
                  >
                    <Icon t={t} categories={categories} />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{title}</span>
                      {note && <span className="block truncate text-caption text-text-secondary">{note}</span>}
                    </span>
                  </button>
                </td>
                <td className={besidePanel} onClick={plain ? undefined : (e) => e.stopPropagation()}>
                  {plain ? (
                    <span className="block truncate text-text-secondary">{category}</span>
                  ) : (
                    <Menu
                      label={`Category of ${title}: ${category}. Change`}
                      trigger={{
                        className: 'tap -ml-2 inline-flex h-8 max-w-full items-center gap-1 rounded-full px-2 hover:bg-navy/5',
                        content: (
                          <>
                            <span className="truncate">{category}</span>
                            <ChevronDown size={14} aria-hidden className="shrink-0 text-text-secondary" />
                          </>
                        ),
                      }}
                      items={[
                        ...recentFor(t, 6)
                          .filter((r) => !sameCategory(r, current))
                          .slice(0, 5)
                          .map((r) => {
                            const c = categories.byId(r.subcategoryId) ?? categories.byId(r.categoryId);
                            return c && { label: c.name, onSelect: () => actions.move(t, r) };
                          }),
                        { label: 'All categories', onSelect: () => onPickAll(t) },
                      ]}
                    />
                  )}
                </td>
                <td><Tag t={t} /></td>
                <td className="text-text-secondary">{shortDay(t.date)}</td>
                <td className="text-right">
                  <Amount value={Math.abs(t.amount)} plus={kind === 'income'} className={`font-medium ${amountClass[kind]}`} />
                </td>
                <td className="pr-2! text-right" onClick={(e) => e.stopPropagation()}>
                  <Menu
                    label={`Actions for ${title}${hidden ? '' : `, ${spoken(Math.abs(t.amount))}`}`}
                    items={[
                      { label: 'Edit', icon: Pencil, onSelect: () => actions.edit(t) },
                      !!t.needsReview && { label: 'Looks right', icon: Check, onSelect: () => actions.approve(t) },
                      { label: 'Delete', icon: Trash2, danger: true, onSelect: () => actions.remove(t) },
                    ]}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
