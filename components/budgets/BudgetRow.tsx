'use client';

import clsx from 'clsx';
import CategoryIcon from '@/components/categories/CategoryIcon';
import Amount, { useSpokenAmount } from '@/components/ui/Amount';
import { RowIcon } from '@/components/ui/Card';
import ProgressBar from '@/components/ui/ProgressBar';
import { useHideAmounts } from '@/context/HideAmountsContext';
import { budgetLine, carryText } from '@/lib/budgets';
import { useCategories } from '@/lib/categories';
import type { BudgetStatus } from '@/types';

export function useBudgetName(budget: BudgetStatus) {
  const categories = useCategories();
  const category = categories.byId(budget.categoryId ?? budget.category);
  return { category, name: category?.name ?? budget.category };
}

export function BudgetBar({ budget, className }: { budget: BudgetStatus; className?: string }) {
  const { hidden } = useHideAmounts();
  const { name } = useBudgetName(budget);
  const line = budgetLine(budget);
  if (line.state === 'none') return null;
  return <ProgressBar className={className} label={`${name}, share used`} value={line.pct} over={line.state === 'over'} hideValue={hidden} />;
}

export function Carry({ budget }: { budget: BudgetStatus }) {
  const carry = carryText(budget);
  return carry && <>{carry.before}<Amount value={carry.amount} />{carry.after}</>;
}

export const wordClass = { none: 'text-text-secondary', left: 'text-text-secondary', used: 'text-text-secondary', near: 'font-medium text-warning-text', over: 'font-medium text-expense-red' };

export default function BudgetRow({ budget, onOpen }: { budget: BudgetStatus; onOpen: () => void }) {
  const spoken = useSpokenAmount();
  const { category, name } = useBudgetName(budget);
  const { state, amount, word, available } = budgetLine(budget);
  const label =
    state === 'none'
      ? `${name}, ${spoken(amount)} spent, no limit`
      : `${name}, ${spoken(amount)} ${state === 'over' ? 'over' : 'left'}, ${spoken(budget.spent)} of ${spoken(available)} used${state === 'near' || state === 'used' ? `, ${word}` : ''}${budget.rollover && budget.carry ? ', carries over' : ''}`;
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        aria-label={label}
        className="flex w-full gap-3 rounded-card px-4 pb-2.5 pt-3 text-left transition-colors duration-[120ms] hover:bg-row-hover focus-visible:-outline-offset-2"
      >
        {category ? <CategoryIcon category={category} size={36} /> : <RowIcon>{name.charAt(0).toUpperCase()}</RowIcon>}
        <span className="block min-w-0 flex-1">
          <span className="flex flex-wrap justify-between gap-x-3">
            <span className="min-w-0 flex-1 basis-24">
              <span className="block truncate text-stat font-medium!">{name}</span>
              <span className="block text-caption text-text-secondary">
                {state === 'none' ? 'No limit' : <><Amount value={budget.spent} /> of <Amount value={available} /></>}
              </span>
            </span>
            <span className="text-right">
              <Amount value={amount} className={clsx('block text-stat font-medium!', state === 'over' && 'text-expense-red')} />
              <span className={clsx('block text-caption', wordClass[state])}>{word}</span>
            </span>
          </span>
          <BudgetBar budget={budget} className="mt-2" />
          {carryText(budget) && (
            <span className="mt-1.5 block text-caption text-text-secondary"><Carry budget={budget} /></span>
          )}
        </span>
      </button>
    </li>
  );
}
