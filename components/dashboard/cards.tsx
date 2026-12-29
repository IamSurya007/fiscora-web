'use client';

import { ArrowLeftRight, Landmark, Receipt, Scale } from 'lucide-react';
import CategoryIcon from '@/components/categories/CategoryIcon';
import NetWorthChange from '@/components/networth/NetWorthChange';
import Sparkline from '@/components/networth/Sparkline';
import Amount, { HeroAmount, useSpokenAmount } from '@/components/ui/Amount';
import { buttonClass } from '@/components/ui/Button';
import { CardLink, Row, RowIcon, Rows, SectionCard, Stat, Stats } from '@/components/ui/Card';
import { Async, EmptyState, PartFailed, RowsSkeleton, StatsSkeleton } from '@/components/ui/States';
import { listOf, useAccounts } from '@/components/transactions/useTransactions';
import { istMonth, shortDay } from '@/lib/dates';
import { useCategories } from '@/lib/categories';
import type { NetWorth, NetWorthPoint } from '@/lib/networth';
import { monthLabel } from '@/lib/review';
import { investmentSummary } from '@/lib/investments';
import { loanSummary } from '@/lib/loans';
import { amountClass, spokenTransaction, transactionCategory, transactionKind, transactionTag, transactionTitle } from '@/lib/transactions';
import { useGet } from '@/lib/useGet';
import type { Expense, ExpenseSummary, Investment, Loan } from '@/types';
import Link from 'next/link';

export function MonthCard() {
  const month = istMonth();
  const query = useGet<ExpenseSummary>('/expenses/summary', { month });
  return (
    <SectionCard title={monthLabel(month)} action={<CardLink href="/review">Month review</CardLink>}>
      <Async query={query} what="this month" skeleton={<StatsSkeleton />}>
        {({ totalExpenses, totalIncome = 0 }) => <MonthTotals spent={totalExpenses} income={totalIncome} />}
      </Async>
    </SectionCard>
  );
}

function MonthTotals({ spent, income }: { spent: number; income: number }) {
  const left = income - spent;
  return (
    <div className="px-4 pb-4 pt-1">
      <p className="text-caption text-text-secondary">Spent</p>
      <HeroAmount value={spent} />
      <Stats className="mt-4">
        <Stat label="Income">
          <Amount value={income} />
        </Stat>
        <Stat label={left < 0 ? 'Over income by' : 'Left'}>
          <Amount value={Math.abs(left)} />
        </Stat>
      </Stats>
    </div>
  );
}

export function RecentTransactions() {
  const query = useGet<Expense[] | { data: Expense[] }>('/expenses', { month: istMonth(), limit: 5 });
  const categories = useCategories();
  const { accounts } = useAccounts();
  const spoken = useSpokenAmount();
  return (
    <SectionCard title="Recent transactions" icon={Receipt} action={<CardLink href="/expenses" label="See all transactions">See all</CardLink>}>
      <Async query={query} what="your transactions" skeleton={<RowsSkeleton rows={5} />}>
        {(data) => {
          const items = listOf(data).slice(0, 5);
          if (items.length === 0) {
            return (
              <EmptyState icon={Receipt} action={<Link href="/expenses" className={buttonClass('secondary', 'sm')}>Go to Transactions</Link>}>
                Nothing recorded this month yet.
              </EmptyState>
            );
          }
          return (
            <Rows>
              {items.map((t) => {
                const { parent, sub } = categories.resolve(t);
                const category = transactionCategory(t, categories);
                const kind = transactionKind(t);
                const title = transactionTitle(t, categories, accounts);
                const tag = transactionTag(t);
                return (
                  <Row
                    key={t.id}
                    href="/expenses"
                    icon={
                      t.transferAccountId ? (
                        <RowIcon><ArrowLeftRight size={18} /></RowIcon>
                      ) : (
                        <CategoryIcon category={sub ?? parent} size={36} />
                      )
                    }
                    title={title}
                    caption={`${t.transferAccountId ? 'Transfer' : category}, ${shortDay(t.date)}`}
                    value={<Amount value={Math.abs(t.amount)} plus={kind === 'income'} className={amountClass[kind]} />}
                    valueCaption={tag && <span className={tag.review ? 'font-medium text-warning-text' : ''}>{tag.text}</span>}
                    label={spokenTransaction(title, category, t, spoken(Math.abs(t.amount)))}
                  />
                );
              })}
            </Rows>
          );
        }}
      </Async>
    </SectionCard>
  );
}

export function NetWorthCard() {
  const current = useGet<NetWorth>('/networth');
  const history = useGet<NetWorthPoint[]>('/networth/history', { days: 90 });
  const points = Array.isArray(history.data) ? history.data : [];
  return (
    <SectionCard title="Net worth" icon={Scale} action={<CardLink href="/networth" label="See more: net worth">See more</CardLink>}>
      <Async query={current} what="your net worth" skeleton={<StatsSkeleton stats={0} />}>
        {(data) => (
          <div className="space-y-3 px-4 pb-4 pt-1">
            <div>
              <HeroAmount value={data.netWorth} size="title" />
              <NetWorthChange history={points} />
            </div>
            {history.error !== undefined ? <PartFailed what="your trend" onRetry={history.reload} /> : <Sparkline points={points} />}
          </div>
        )}
      </Async>
    </SectionCard>
  );
}

export function LoansAndInvestments() {
  const loans = useGet<Loan[] | { data: Loan[] }>('/loans');
  const investments = useGet<Investment[] | { data: Investment[] }>('/investments');
  return (
    <SectionCard title="Loans and investments" icon={Landmark}>
      <Async query={loans} what="your loans" skeleton={<RowsSkeleton rows={2} />}>
        {(d) => {
          const { owedLabel, owed, toReceive } = loanSummary(listOf(d));
          return (
            <Rows plain>
              <Row href="/loans" title={owedLabel} value={<Amount value={owed} />} />
              <Row href="/loans" title="Owed to you" value={<Amount value={toReceive} />} />
            </Rows>
          );
        }}
      </Async>
      <div className="mx-4 h-px bg-border-light" />
      <Async query={investments} what="your investments" skeleton={<RowsSkeleton rows={2} />}>
        {(d) => {
          const { deposits, monthly } = investmentSummary(listOf(d));
          return (
            <Rows plain>
              <Row href="/investments" title="In deposits" value={<Amount value={deposits} />} />
              <Row href="/investments" title="Going in monthly" value={<Amount value={monthly} />} />
            </Rows>
          );
        }}
      </Async>
    </SectionCard>
  );
}
