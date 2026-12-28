'use client';

import { PieChart } from 'lucide-react';
import { useState } from 'react';
import BudgetDetails from '@/components/budgets/BudgetDetails';
import { LimitModal, LimitsModal } from '@/components/budgets/BudgetForms';
import BudgetRow from '@/components/budgets/BudgetRow';
import PageHeader from '@/components/layout/PageHeader';
import Amount, { HeroAmount } from '@/components/ui/Amount';
import Button from '@/components/ui/Button';
import { SectionCard } from '@/components/ui/Card';
import MonthStepper from '@/components/ui/MonthStepper';
import ProgressBar from '@/components/ui/ProgressBar';
import { Async, EmptyState, PartFailed, RowsSkeleton, StatsSkeleton } from '@/components/ui/States';
import { useHideAmounts } from '@/context/HideAmountsContext';
import { sumAmounts, toPaise } from '@/lib/amount';
import { budgetLine, budgetOverview } from '@/lib/budgets';
import { istMonth } from '@/lib/dates';
import { useGet } from '@/lib/useGet';
import type { BudgetStatus, ExpenseSummary } from '@/types';

interface Status {
  budgets: BudgetStatus[];
  safeToSpend?: { fromIncome: number; daysLeft: number } | null;
}

const keyOf = (b: BudgetStatus) => `${b.month ?? ''}:${b.categoryId ?? b.category}`;

export default function BudgetsView() {
  const [month, setMonth] = useState(() => istMonth());
  const query = useGet<Status | BudgetStatus[]>(`/budgets/${month}/status`);
  const summary = useGet<ExpenseSummary>('/expenses/summary', { month });
  const status: Status = Array.isArray(query.data) ? { budgets: query.data } : { ...query.data, budgets: query.data?.budgets ?? [] };
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [editKey, setEditKey] = useState<string | null>(null);
  const [setting, setSetting] = useState(false);
  const opened = status.budgets.find((b) => keyOf(b) === openKey);
  const editing = status.budgets.find((b) => keyOf(b) === editKey);
  const rows = status.budgets
    .map((b) => ({ b, line: budgetLine(b) }))
    .sort((x, y) => Number(x.line.state === 'none') - Number(y.line.state === 'none') || y.line.pct - x.line.pct || y.b.spent - x.b.spent);
  const elsewhere = summary.data && query.data ? toPaise(summary.data.totalExpenses - sumAmounts(status.budgets.map((b) => b.spent))) : 0;

  return (
    <>
      <PageHeader title="Budgets" action={<Button type="button" id="edit-budgets-btn" onClick={() => setSetting(true)}>Set limits</Button>} />
      <div className="space-y-3 md:space-y-4">
        <section aria-label="Overall" className="card p-4">
          <div className="-ml-2 -mt-2 mb-1">
            <MonthStepper
              id="budget-month-picker"
              month={month}
              allowFuture
              onChange={(m) => {
                setMonth(m);
                setOpenKey(null);
              }}
            />
          </div>
          <Async query={query} what="your budgets" skeleton={<StatsSkeleton stats={1} />}>
            {() => <Overview status={status} month={month} onAdd={() => setSetting(true)} />}
          </Async>
        </section>
        {!query.error && (query.loading || rows.length > 0) && (
          <SectionCard title="Categories">
            {query.loading ? (
              <RowsSkeleton rows={5} />
            ) : (
              <ul className="pb-2 lg:grid lg:grid-cols-2 lg:gap-x-4" id="budgets-list">
                {rows.map(({ b }) => <BudgetRow key={keyOf(b)} budget={b} onOpen={() => setOpenKey(keyOf(b))} />)}
              </ul>
            )}
            {summary.error !== undefined && rows.length > 0 && (
              <PartFailed what="spending outside your budgets" onRetry={summary.reload} className="border-t border-border-light px-4 py-3" />
            )}
            {elsewhere > 0 && rows.length > 0 && (
              <p className="border-t border-border-light px-4 py-3 text-meta text-text-secondary">
                Not in any budget: <Amount value={elsewhere} />
              </p>
            )}
          </SectionCard>
        )}
      </div>

      {opened && !editing && <BudgetDetails budget={opened} month={month} onClose={() => setOpenKey(null)} onEdit={() => setEditKey(keyOf(opened))} />}
      {editing && <LimitModal budget={editing} onClose={() => setEditKey(null)} onSaved={query.reload} />}
      {setting && <LimitsModal month={month} onClose={() => setSetting(false)} onSaved={query.reload} />}
    </>
  );
}

function Overview({ status, month, onAdd }: { status: Status; month: string; onAdd: () => void }) {
  const { hidden } = useHideAmounts();
  const o = budgetOverview(status.budgets, month);
  if (o.count === 0) {
    return (
      <EmptyState icon={PieChart} action={<Button type="button" size="sm" variant="secondary" onClick={onAdd}>Set limits</Button>}>
        Set a monthly limit for a category to see what is left to spend.
      </EmptyState>
    );
  }
  const over = o.left < 0;
  const past = month < istMonth();
  const income = o.today ? status.safeToSpend?.fromIncome : undefined;
  const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;
  return (
    <>
      <p className="text-caption text-text-secondary">{over ? 'Over budget by' : past ? 'Left over' : 'Left to spend'}</p>
      <HeroAmount value={Math.abs(o.left)} className={over ? 'text-expense-red' : ''} />
      <ProgressBar
        className="mb-2.5 mt-3"
        label="Share of all budgets used"
        value={o.pct}
        over={over}
        hideValue={hidden}
        mark={o.today && (o.today.day / o.today.days) * 100}
      />
      <div className="flex flex-wrap justify-between gap-x-3 text-meta text-text-secondary">
        <span><Amount value={o.spent} /> of <Amount value={o.available} /></span>
        {o.today && <span>Day {o.today.day} of {o.today.days}</span>}
      </div>
      {o.today && (
        <p className="mt-3">
          {o.perDay ? <>About <Amount value={o.perDay} /> a day for {days(o.today.left)}.</> : `${days(o.today.left)} left this month.`}
        </p>
      )}
      {income !== undefined && (
        <p className="mt-1 text-caption text-text-secondary">
          {income < 0 ? <>Over this month&apos;s income by <Amount value={-income} /></> : <><Amount value={income} /> left from this month&apos;s income</>}
        </p>
      )}
    </>
  );
}
