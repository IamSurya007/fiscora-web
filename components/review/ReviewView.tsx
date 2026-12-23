'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { Skeleton } from '@/components/ui/Skeleton';
import ProgressBar from '@/components/ui/ProgressBar';
import { useFormatINR } from '@/context/HideAmountsContext';
import { formatDate } from '@/lib/formatters';
import { budgetSummary, comparisonLabel, monthLabel, projectedSpend, type BudgetLine, type MonthReview } from '@/lib/review';

const loading = () => <Skeleton className="h-52 w-full" />;
const DailySpendChart = dynamic(() => import('./ReviewCharts').then((m) => m.DailySpendChart), { ssr: false, loading });
const TrendChart = dynamic(() => import('./ReviewCharts').then((m) => m.TrendChart), { ssr: false, loading });

function Change({ pct, against, goodWhenDown }: { pct: number | null; against: string; goodWhenDown?: boolean }) {
  if (pct === null) return <span className="text-xs text-[#5B6480]">nothing in {against} to compare</span>;
  if (pct === 0) {
    return <span className="inline-flex items-center gap-1 text-xs text-[#5B6480]"><Minus size={14} /> same as {against}</span>;
  }
  const up = pct > 0;
  const good = goodWhenDown ? !up : up;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center text-xs font-medium ${good ? 'text-[#1A7A4A]' : 'text-[#C0293E]'}`}>
      <Icon size={14} aria-hidden /> {Math.abs(pct)}% {up ? 'more' : 'less'} than {against}
    </span>
  );
}

function Section({ title, note, children, className = '' }: { title: string; note?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`card p-5 break-inside-avoid ${className}`}>
      <h2 className="text-sm font-semibold text-[#0D1B3E]">{title}</h2>
      {note && <p className="text-xs text-[#5B6480] mt-0.5">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** The chart's numbers as text, for screen readers and anyone who prefers a table. */
function Numbers({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <details className="mt-3 text-xs text-[#5B6480] print:hidden">
      <summary className="cursor-pointer hover:text-[#0D1B3E]">Show as a table</summary>
      <div className="mt-2 max-h-56 overflow-y-auto">
        <table className="w-full tabular-nums">
          <thead>
            <tr>{head.map((h, i) => <th key={h} scope="col" className={`py-1 font-medium ${i ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]} className="border-t border-[#E4E7EF]">
                {r.map((c, i) => <td key={i} className={`py-1 text-[#0D1B3E] ${i ? 'text-right' : ''}`}>{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export default function ReviewView({ data, budgets }: { data: MonthReview; budgets: BudgetLine[] }) {
  const formatINR = useFormatINR();
  const against = comparisonLabel(data);
  const inProgress = data.comparedWith === 'sameDays';
  const projected = projectedSpend(data);
  const { lines, over } = budgetSummary(budgets);
  const top = Math.max(1, ...data.topCategories.map((c) => c.spent));
  const { biggestUp: up, biggestDown: down } = data;

  if (data.transactionCount === 0) {
    return (
      <div className="card p-10 text-center">
        <p className="text-sm font-semibold text-[#0D1B3E]">Nothing to review for {monthLabel(data.month)}</p>
        <p className="text-sm text-[#5B6480] mt-1">Income and spending you add will show up here.</p>
        <Link href="/expenses" className="inline-block mt-4 text-sm font-semibold text-[#2460C0] hover:underline">Go to expenses</Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-5">
          <p className="text-xs text-[#5B6480]">Spent</p>
          <p className="text-2xl font-bold text-[#0D1B3E] mt-1 [overflow-wrap:anywhere]">{formatINR(data.spent)}</p>
          <Change pct={data.spentChangePct} against={against} goodWhenDown />
        </div>
        <div className="card p-5">
          <p className="text-xs text-[#5B6480]">Income</p>
          <p className="text-2xl font-bold text-[#0D1B3E] mt-1 [overflow-wrap:anywhere]">{formatINR(data.income)}</p>
          <Change pct={data.incomeChangePct} against={against} />
        </div>
        <div className="card p-5">
          <p className="text-xs text-[#5B6480]">{data.net >= 0 ? 'Saved' : 'Overspent'}</p>
          <p className={`text-2xl font-bold mt-1 [overflow-wrap:anywhere] ${data.net >= 0 ? 'text-[#1A7A4A]' : 'text-[#C0293E]'}`}>
            {formatINR(Math.abs(data.net))}
          </p>
          <p className="text-xs text-[#5B6480]">
            {data.savingsRate === null ? 'no income recorded' : data.net >= 0 ? `${data.savingsRate}% of income` : 'more than you earned'}
          </p>
        </div>
      </div>

      <div className="card p-5 text-sm text-[#0D1B3E] space-y-1.5">
        {projected !== null && (
          <p>If the days left are typical, you will spend about <strong>{formatINR(projected)}</strong> this month.</p>
        )}
        {up && (
          <p><strong>{up.name}</strong> rose the most: {formatINR(up.spent)}, which is {formatINR(up.change)} more than {against}.</p>
        )}
        {down && (
          <p><strong>{down.name}</strong> fell the most: {formatINR(down.spent)}, which is {formatINR(Math.abs(down.change))} less than {against}.</p>
        )}
        <p>
          You spent nothing on <strong>{data.noSpendDays}</strong> of {data.daysElapsed} days{inProgress ? ' so far' : ''}, across{' '}
          {data.transactionCount} transaction{data.transactionCount === 1 ? '' : 's'}.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <Section title="Spending by day" note={monthLabel(data.month)}>
          <DailySpendChart review={data} />
          <Numbers
            head={['Day', 'Spent']}
            rows={[
              ...data.daily.slice(0, data.daysElapsed).map((d) => [String(d.day), formatINR(d.spent)]),
              ['Average', formatINR(Math.round(data.dailyAverage))],
            ]}
          />
        </Section>
        <Section title="Last six months" note={inProgress ? `${monthLabel(data.month, 'short')} is still in progress` : undefined}>
          <TrendChart review={data} />
          <Numbers
            head={['Month', 'Income', 'Spent']}
            rows={data.trend.map((t) => [monthLabel(t.month), formatINR(t.income), formatINR(t.spent)])}
          />
        </Section>

        <Section title="Where it went" note={`Change is against ${against}`}>
          <ul className="space-y-3">
            {data.topCategories.map((c) => (
              <li key={c.categoryId}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate text-[#0D1B3E]">{c.name}</span>
                  <span className="shrink-0 font-semibold text-[#0D1B3E]">{formatINR(c.spent)}</span>
                </div>
                <div className="mt-1 h-2" aria-hidden>
                  <div className="h-full rounded-r bg-[#3D7FE8]" style={{ width: `${(c.spent / top) * 100}%` }} />
                </div>
                <p className="mt-1 text-xs text-[#5B6480]">
                  {c.share}% of spending
                  {c.prevSpent === 0 ? ' · new' : c.change !== 0 && ` · ${formatINR(Math.abs(c.change))} ${c.change > 0 ? 'more' : 'less'}`}
                </p>
              </li>
            ))}
            {data.topCategories.length === 0 && <li className="text-sm text-[#5B6480]">No spending this month.</li>}
          </ul>
        </Section>

        <div className="space-y-4">
          {lines.length > 0 && (
            <Section title="Budgets" note={over ? `${over} of ${lines.length} over budget` : `All ${lines.length} within budget`}>
              <ul className="space-y-3">
                {lines.map((b) => (
                  <li key={b.categoryId ?? b.category}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate text-[#0D1B3E]">{b.category}</span>
                      <span className="shrink-0 text-xs text-[#5B6480]">
                        <strong className="text-[#0D1B3E]">{formatINR(b.spent)}</strong> of {formatINR(b.available)}
                        {b.spent > b.available ? ' · over' : ''}
                      </span>
                    </div>
                    <ProgressBar value={b.pct} status={b.spent > b.available ? 'exceeded' : b.pct >= 80 ? 'warning' : 'ok'} />
                  </li>
                ))}
              </ul>
            </Section>
          )}
          <Section title="Biggest purchases">
            <ul className="divide-y divide-[#E4E7EF]">
              {data.biggest.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate text-[#0D1B3E]">{b.merchant}</span>
                    <span className="text-xs text-[#5B6480]">{formatDate(b.date)} · {b.category}</span>
                  </span>
                  <span className="shrink-0 font-semibold text-[#0D1B3E]">{formatINR(b.amount)}</span>
                </li>
              ))}
              {data.biggest.length === 0 && <li className="text-sm text-[#5B6480]">No purchases this month.</li>}
            </ul>
          </Section>
        </div>
      </div>
    </div>
  );
}
