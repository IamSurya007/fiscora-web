'use client';

import Link from 'next/link';
import Amount, { HeroAmount } from '@/components/ui/Amount';
import Button, { buttonClass } from '@/components/ui/Button';
import DetailSheet from '@/components/ui/DetailSheet';
import { budgetLine, carryText, monthDay } from '@/lib/budgets';
import { monthLabel } from '@/lib/review';
import type { BudgetStatus } from '@/types';
import { BudgetBar, Carry, useBudgetName } from './BudgetRow';

export default function BudgetDetails({ budget, month, onClose, onEdit }: { budget: BudgetStatus; month: string; onClose: () => void; onEdit: () => void }) {
  const { name } = useBudgetName(budget);
  const { state, amount, available } = budgetLine(budget);
  const today = monthDay(month);
  const perDay = today && (state === 'left' || state === 'near') ? Math.floor(amount / today.left) : 0;
  const inMonth = `in ${monthLabel(month).split(' ')[0]}`;
  return (
    <DetailSheet
      title={name}
      onClose={onClose}
      footer={
        <>
          <Link
            href={`/expenses?month=${month}&category=${encodeURIComponent(budget.categoryId ?? budget.category)}`}
            className={buttonClass('secondary')}
          >
            See payments
          </Link>
          <Button type="button" id="budget-edit-limit-btn" onClick={onEdit}>{state === 'none' ? 'Set limit' : 'Edit limit'}</Button>
        </>
      }
    >
      <HeroAmount value={amount} className={state === 'over' ? 'text-expense-red' : ''} />
      <p className="text-text-secondary">
        {state === 'none' ? 'spent' : state === 'over' ? 'over' : 'left'} {inMonth}
      </p>
      <BudgetBar budget={budget} className="mb-2 mt-4" />
      <p className="text-meta text-text-secondary">
        {state === 'none' ? 'No limit' : <><Amount value={budget.spent} /> of <Amount value={available} /> used</>}
      </p>
      {carryText(budget) && <p className="mt-1 text-meta text-text-secondary"><Carry budget={budget} /></p>}
      {perDay > 0 && today && (
        <p className="mt-3">About <Amount value={perDay} /> a day for {today.left} day{today.left === 1 ? '' : 's'}.</p>
      )}
      <p className="mt-3 text-caption text-text-secondary">{budget.month && budget.month !== 'all' ? `This limit is for ${monthLabel(budget.month)} only.` : 'This limit is used every month.'}</p>
    </DetailSheet>
  );
}
