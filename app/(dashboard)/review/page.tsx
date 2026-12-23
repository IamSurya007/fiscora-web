'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Printer } from 'lucide-react';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import ReviewView from '@/components/review/ReviewView';
import { toMonthString } from '@/lib/formatters';
import { monthLabel, shiftMonth, type BudgetLine, type MonthReview } from '@/lib/review';

const arrow =
  'p-2 rounded-lg border border-[#E4E7EF] bg-white text-[#0D1B3E] hover:bg-[#EEF1F8] disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-[#3D7FE8]';

/** Month in review: totals, trends, categories, budgets and the biggest purchases. */
export default function ReviewPage() {
  const thisMonth = toMonthString();
  const [month, setMonth] = useState(thisMonth);
  const [result, setResult] = useState<{ review: MonthReview; budgets: BudgetLine[] } | null>(null);
  const [failedMonth, setFailedMonth] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    Promise.all([
      api.get<MonthReview>('/insights/month-review', { params: { month }, signal }),
      // The review is still useful without budgets.
      api.get(`/budgets/${month}/status`, { signal }).then((r) => (r.data?.budgets ?? r.data ?? []) as BudgetLine[]).catch(() => []),
    ])
      .then(([r, budgets]) => {
        if (signal.aborted) return;
        setResult({ review: r.data, budgets: Array.isArray(budgets) ? budgets : [] });
        setFailedMonth(null);
      })
      .catch(() => !signal.aborted && setFailedMonth(month));
    return () => controller.abort();
  }, [month, attempt]);

  const failed = failedMonth === month;
  const refreshing = result !== null && result.review.month !== month && !failed;

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0D1B3E]">Month in review</h1>
          <p className="text-sm text-[#5B6480] mt-1" aria-live="polite">{monthLabel(month)}</p>
        </div>
        <div className="flex items-center gap-2 print:hidden">
          <button type="button" className={arrow} aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}>
            <ChevronLeft size={18} />
          </button>
          <Input
            id="review-month"
            type="month"
            aria-label="Month"
            max={thisMonth}
            value={month}
            // Clearing the field gives an empty value; future months have no review.
            onChange={(e) => e.target.value && e.target.value <= thisMonth && setMonth(e.target.value)}
          />
          <button type="button" className={arrow} aria-label="Next month" disabled={month >= thisMonth} onClick={() => setMonth(shiftMonth(month, 1))}>
            <ChevronRight size={18} />
          </button>
          <Button variant="secondary" size="sm" className="h-9 shrink-0" onClick={() => window.print()} disabled={!result || failed || refreshing}>
            <Printer size={15} /> Print
          </Button>
        </div>
      </div>

      {failed ? (
        <div className="card p-8 text-center text-sm text-[#5B6480] space-y-3">
          <p>Could not load the review for {monthLabel(month)}.</p>
          <Button size="sm" variant="secondary" onClick={() => { setFailedMonth(null); setAttempt(attempt + 1); }}>Try again</Button>
        </div>
      ) : !result ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4" aria-busy="true">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-28 w-full" />)}
          <Skeleton className="h-72 w-full sm:col-span-3" />
        </div>
      ) : (
        // While another month loads the current one stays, dimmed, so nothing jumps.
        <div className={refreshing ? 'opacity-50 transition-opacity' : 'transition-opacity'} aria-busy={refreshing}>
          <ReviewView data={result.review} budgets={result.budgets} />
        </div>
      )}
    </div>
  );
}
