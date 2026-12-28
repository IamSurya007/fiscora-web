'use client';

import { Printer } from 'lucide-react';
import { useState } from 'react';
import PageHeader from '@/components/layout/PageHeader';
import ReviewView from '@/components/review/ReviewView';
import Button from '@/components/ui/Button';
import MonthStepper from '@/components/ui/MonthStepper';
import { Async, Skeleton, StatsSkeleton } from '@/components/ui/States';
import { istMonth } from '@/lib/dates';
import { monthLabel, type BudgetLine, type MonthReview } from '@/lib/review';
import { useGet } from '@/lib/useGet';

/** Month in review: totals, trends, categories, budgets and the biggest purchases. */
export default function MonthReviewView() {
  const [month, setMonth] = useState(() => istMonth());
  const review = useGet<MonthReview>('/insights/month-review', { month });
  const budgets = useGet<{ budgets?: BudgetLine[] } | BudgetLine[]>(`/budgets/${month}/status`);
  const lines = Array.isArray(budgets.data) ? budgets.data : (budgets.data?.budgets ?? []);
  const ready = review.data?.month === month && !review.refreshing;

  return (
    <>
      <PageHeader
        title="Month review"
        action={
          <Button
            type="button"
            variant="secondary"
            onClick={() => window.print()}
            disabled={!ready}
            aria-label="Print"
            className="max-[359px]:w-9 max-[359px]:px-0"
          >
            <Printer size={16} aria-hidden /> <span className="max-[359px]:hidden">Print</span>
          </Button>
        }
      />
      <div className="mb-3 flex justify-center md:mb-4 md:justify-start print:hidden">
        <MonthStepper month={month} onChange={setMonth} id="review-month" />
      </div>
      <p className="mb-3 hidden text-heading print:block">{monthLabel(month)}</p>
      <Async
        query={review}
        what={`the review for ${monthLabel(month)}`}
        skeleton={
          <div className="space-y-3 md:space-y-4">
            <div className="card">
              <StatsSkeleton hero={false} stats={3} />
            </div>
            <div className="card p-4">
              <Skeleton className="h-72 w-full" />
            </div>
          </div>
        }
      >
        {(data) => <ReviewView data={data} budgets={lines} budgetsFailed={budgets.error !== undefined} onRetryBudgets={budgets.reload} />}
      </Async>
    </>
  );
}
