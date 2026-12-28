'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowDownRight, ArrowUpRight, BarChart3 } from 'lucide-react';
import type { ReactNode } from 'react';
import { ChartTable } from '@/components/charts/parts';
import Amount, { HeroAmount } from '@/components/ui/Amount';
import { buttonClass } from '@/components/ui/Button';
import { Row, Rows, SectionCard } from '@/components/ui/Card';
import ProgressBar from '@/components/ui/ProgressBar';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { useFormatINR, useHideAmounts } from '@/context/HideAmountsContext';
import { shortDay } from '@/lib/dates';
import { budgetSummary, comparisonLabel, monthLabel, projectedSpend, type BudgetLine, type MonthReview } from '@/lib/review';

const loading = () => <Skeleton className="h-55 w-full" />;
const DailySpendChart = dynamic(() => import('./ReviewCharts').then((m) => m.DailySpendChart), { ssr: false, loading });
const TrendChart = dynamic(() => import('./ReviewCharts').then((m) => m.TrendChart), { ssr: false, loading });

function Change({ pct, against }: { pct: number | null; against: string }) {
  if (pct === null) return <>Nothing in {against} to compare</>;
  if (pct === 0) return <>Same as {against}</>;
  const Icon = pct > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex items-center gap-0.5">
      <Icon size={14} aria-hidden className="shrink-0" /> {Math.abs(pct)}% {pct > 0 ? 'more' : 'less'} than {against}
    </span>
  );
}

const Figure = ({ label, value, note }: { label: string; value: number; note: ReactNode }) => (
  <div className="min-w-0">
    <p className="text-caption text-text-secondary">{label}</p>
    <HeroAmount value={value} size="title" />
    <p className="text-caption text-text-secondary">{note}</p>
  </div>
);

export default function ReviewView({
  data, budgets, budgetsFailed, onRetryBudgets,
}: {
  data: MonthReview;
  budgets: BudgetLine[];
  budgetsFailed?: boolean;
  onRetryBudgets: () => void;
}) {
  const formatINR = useFormatINR();
  const { hidden } = useHideAmounts();
  const against = comparisonLabel(data);
  const inProgress = data.comparedWith === 'sameDays';
  const projected = projectedSpend(data);
  const { lines, over } = budgetSummary(budgets);
  const top = Math.max(1, ...data.topCategories.map((c) => c.spent));
  const { biggestUp: up, biggestDown: down } = data;

  if (data.transactionCount === 0) {
    return (
      <div className="card">
        <EmptyState icon={BarChart3} action={<Link href="/expenses" className={buttonClass('secondary', 'sm')}>Go to Transactions</Link>}>
          Nothing to review for {monthLabel(data.month)}. Income and spending you add will show up here.
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="space-y-3 md:space-y-4">
      <section aria-label="Totals" className="card grid grid-cols-1 gap-4 p-4 sm:grid-cols-3">
        <Figure label="Spent" value={data.spent} note={<Change pct={data.spentChangePct} against={against} />} />
        <Figure label="Income" value={data.income} note={<Change pct={data.incomeChangePct} against={against} />} />
        <Figure
          label={data.net >= 0 ? 'Saved' : 'Over income by'}
          value={Math.abs(data.net)}
          note={data.savingsRate === null ? 'No income recorded' : data.net >= 0 ? `${data.savingsRate}% of income` : 'More than you earned'}
        />
      </section>

      <SectionCard title="What changed">
        <div className="space-y-1.5 px-4 pb-4 pt-1">
          {projected !== null && (
            <p>
              If the days left are typical, you will spend about <Amount value={projected} className="font-medium" /> this month.
            </p>
          )}
          {up && (
            <p>
              <b className="font-medium">{up.name}</b> rose the most: <Amount value={up.spent} />, which is <Amount value={up.change} /> more than {against}.
            </p>
          )}
          {down && (
            <p>
              <b className="font-medium">{down.name}</b> fell the most: <Amount value={down.spent} />, which is <Amount value={Math.abs(down.change)} /> less than {against}.
            </p>
          )}
          <p>
            You spent nothing on {data.noSpendDays} of {data.daysElapsed} days{inProgress ? ' so far' : ''}, across {data.transactionCount} transaction
            {data.transactionCount === 1 ? '' : 's'}.
          </p>
        </div>
      </SectionCard>

      <div className="grid grid-cols-1 items-start gap-3 md:gap-4 lg:grid-cols-2">
        <SectionCard title="Spending by day">
          <div className="px-4 pb-4">
            <DailySpendChart review={data} />
            <ChartTable
              head={['Day', 'Spent']}
              rows={[
                ...data.daily.slice(0, data.daysElapsed).map((d) => [String(d.day), formatINR(d.spent)]),
                ['Average', formatINR(Math.round(data.dailyAverage))],
              ]}
            />
          </div>
        </SectionCard>
        <SectionCard title="Last six months">
          <div className="px-4 pb-4">
            <TrendChart review={data} />
            {inProgress && <p className="mt-2 text-caption text-text-secondary">{monthLabel(data.month, 'short')} is still in progress.</p>}
            <ChartTable
              head={['Month', 'Income', 'Spent']}
              rows={data.trend.map((t) => [monthLabel(t.month), formatINR(t.income), formatINR(t.spent)])}
            />
          </div>
        </SectionCard>

        <SectionCard title="Where it went">
          <ul className="space-y-3 px-4 pb-4 pt-1">
            {data.topCategories.map((c) => (
              <li key={c.categoryId}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate font-medium">{c.name}</span>
                  <Amount value={c.spent} className="font-medium" />
                </div>
                <ProgressBar className="my-1.5" label={`${c.name}, compared with the largest category`} value={(c.spent / top) * 100} hideValue={hidden} />
                <p className="text-caption text-text-secondary">
                  {c.share}% of spending
                  {c.prevSpent === 0
                    ? ', new'
                    : c.change !== 0 && (
                        <>
                          , <Amount value={Math.abs(c.change)} /> {c.change > 0 ? 'more' : 'less'} than {against}
                        </>
                      )}
                </p>
              </li>
            ))}
            {data.topCategories.length === 0 && <li className="text-text-secondary">No spending this month.</li>}
          </ul>
        </SectionCard>

        <div className="space-y-3 md:space-y-4">
          {budgetsFailed && (
            <SectionCard title="Budgets">
              <ErrorState what="your budgets" onRetry={onRetryBudgets} />
            </SectionCard>
          )}
          {lines.length > 0 && (
            <SectionCard
              title="Budgets"
              action={<span className="text-caption">{over ? `${over} of ${lines.length} over budget` : `All ${lines.length} within budget`}</span>}
            >
              <ul className="space-y-3 px-4 pb-4 pt-1">
                {lines.map((b) => {
                  const isOver = b.spent > b.available;
                  return (
                    <li key={b.categoryId ?? b.category}>
                      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3">
                        <span className="min-w-0 truncate font-medium">{b.category}</span>
                        <span className="text-caption text-text-secondary">
                          <Amount value={b.spent} /> of <Amount value={b.available} />
                          {isOver && <span className="text-expense-red">, over</span>}
                        </span>
                      </div>
                      <ProgressBar label={`${b.category}, share of budget used`} value={b.pct} over={isOver} hideValue={hidden} />
                    </li>
                  );
                })}
              </ul>
            </SectionCard>
          )}
          <SectionCard title="Biggest purchases">
            <Rows plain>
              {data.biggest.map((b) => (
                <Row key={b.id} title={b.merchant} caption={`${b.category}, ${shortDay(b.date)}`} value={<Amount value={b.amount} />} />
              ))}
            </Rows>
            {data.biggest.length === 0 && <p className="px-4 pb-4 pt-1 text-text-secondary">No purchases this month.</p>}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
