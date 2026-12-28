'use client';

import { Briefcase } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import PageHeader from '@/components/layout/PageHeader';
import Amount, { HeroAmount } from '@/components/ui/Amount';
import { buttonClass } from '@/components/ui/Button';
import { SectionCard, Stat, Stats } from '@/components/ui/Card';
import { Segmented } from '@/components/ui/Choice';
import { Fact, Facts } from '@/components/ui/DetailSheet';
import { FilterSelect } from '@/components/ui/Field';
import MonthStepper from '@/components/ui/MonthStepper';
import { Async, EmptyState, RowsSkeleton, StatsSkeleton } from '@/components/ui/States';
import { istMonth } from '@/lib/dates';
import { monthLabel } from '@/lib/review';
import { fyOf, previousFy } from '@/lib/tax';
import { useGet } from '@/lib/useGet';

interface BusinessPnl {
  from: string;
  to: string;
  revenue: number;
  expenses: number;
  expensesByCategory: { categoryId: string; category: string; total: number; count: number }[];
  netProfit: number;
  ownerDraws: number;
  owedToYou: number;
  months: { month: string; revenue: number; expenses: number; netProfit: number }[];
}

/** Business profit and loss: business-scope revenue and expenses, owner draws and what the business owes you. */
export default function BusinessView() {
  const [month, setMonth] = useState(() => istMonth());
  const [fy, setFy] = useState(() => fyOf());
  const [view, setView] = useState<'month' | 'year'>('month');
  const start = Number(fy.slice(0, 4));
  const query = useGet<BusinessPnl>('/business/pnl', view === 'month' ? { month } : { from: `${start}-04`, to: `${start + 1}-03` });
  const years = Array.from({ length: 5 }).reduce<string[]>((list) => [...list, previousFy(list[list.length - 1])], [fyOf()]);
  const { data } = query;
  const blank = data && data.revenue === 0 && data.expenses === 0 && data.ownerDraws === 0 && data.owedToYou === 0;

  return (
    <>
      <PageHeader title="Business" />
      <div className="space-y-3 md:space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <Segmented
            label="Period"
            className="w-44"
            options={[
              { value: 'month', label: 'Month' },
              { value: 'year', label: 'Year' },
            ]}
            value={view}
            onChange={setView}
          />
          {view === 'month' ? (
            <MonthStepper id="business-month" month={month} onChange={setMonth} />
          ) : (
            <FilterSelect id="business-year" label="Financial year" options={years.map((y) => ({ value: y, label: `FY ${y}` }))} value={fy} onChange={setFy} />
          )}
        </div>

        <section aria-label="Profit" className="card p-4">
          <Async query={query} what="your profit and loss" skeleton={<StatsSkeleton />}>
            {(d) => (
              <>
                <p className="text-caption text-text-secondary">{d.netProfit < 0 ? 'Net loss' : 'Net profit'}</p>
                <HeroAmount value={d.netProfit} />
                <Stats className="mt-4">
                  <Stat label="Revenue"><Amount value={d.revenue} /></Stat>
                  <Stat label="Expenses"><Amount value={d.expenses} /></Stat>
                </Stats>
                {blank && (
                  <p className="mt-4 text-text-secondary">
                    No business transactions in this period. Mark transactions as Business, or set an account to Business in Accounts.
                  </p>
                )}
              </>
            )}
          </Async>
        </section>

        {!query.error && (
          <div className="grid grid-cols-1 items-start gap-3 md:gap-4 lg:grid-cols-2">
            <SectionCard title="Expenses by category">
              {!data ? (
                <RowsSkeleton rows={3} />
              ) : data.expensesByCategory.length === 0 ? (
                <EmptyState icon={Briefcase} action={<Link href="/expenses" className={buttonClass('secondary', 'sm')}>Go to Transactions</Link>}>
                  No business expenses in this period.
                </EmptyState>
              ) : (
                <div className="px-4 pb-2">
                  <Facts>
                    {data.expensesByCategory.map((c) => (
                      <Fact key={c.categoryId} label={c.category}><Amount value={c.total} /></Fact>
                    ))}
                  </Facts>
                </div>
              )}
            </SectionCard>

            <SectionCard title="Between you and the business">
              {!data ? (
                <RowsSkeleton rows={2} />
              ) : (
                <div className="px-4 pb-4">
                  <Facts>
                    <Fact label="Owner draws (business to personal accounts)"><Amount value={data.ownerDraws} /></Fact>
                    <Fact label="Owed to you by the business"><Amount value={data.owedToYou} className="font-medium" /></Fact>
                  </Facts>
                  <p className="mt-1 text-caption text-text-secondary">Owed to you counts business expenses you paid from a personal account.</p>
                </div>
              )}
            </SectionCard>
          </div>
        )}

        {view === 'year' && data && data.months.length > 0 && (
          <SectionCard title="By month">
            <div role="region" aria-label="By month" tabIndex={0} className="thin-scroll overflow-x-auto rounded-b-card px-4 pb-3 focus-visible:-outline-offset-2">
              <table className="w-full min-w-[30rem]">
                <thead>
                  <tr className="text-caption text-text-secondary [&>th]:py-2 [&>th]:pl-4 [&>th]:text-right [&>th]:font-medium">
                    <th scope="col" className="pl-0! text-left!">Month</th>
                    <th scope="col">Revenue</th>
                    <th scope="col">Expenses</th>
                    <th scope="col">Net</th>
                  </tr>
                </thead>
                <tbody>
                  {data.months.map((m) => (
                    <tr key={m.month} className="border-t border-border-light [&>td]:py-2.5 [&>td]:pl-4 [&>td]:text-right">
                      <td className="whitespace-nowrap pl-0! text-left!">{monthLabel(m.month)}</td>
                      <td><Amount value={m.revenue} /></td>
                      <td><Amount value={m.expenses} /></td>
                      <td><Amount value={m.netProfit} className="font-medium" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        )}
      </div>
    </>
  );
}
