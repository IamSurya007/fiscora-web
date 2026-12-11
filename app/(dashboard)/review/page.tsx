'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import Input from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatDate, toMonthString } from '@/lib/formatters';
import { useFormatINR } from '@/context/HideAmountsContext';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';

interface CategoryChange {
  categoryId: string;
  name: string;
  spent: number;
  prevSpent: number;
  change: number;
  changePct: number | null;
}

interface MonthReview {
  month: string;
  income: number;
  spent: number;
  net: number;
  savingsRate: number | null;
  previous: { income: number; spent: number };
  spentChangePct: number | null;
  incomeChangePct: number | null;
  topCategories: CategoryChange[];
  biggestUp: CategoryChange | null;
  biggestDown: CategoryChange | null;
  biggest: { id: string; date: string; amount: number; merchant: string; category: string }[];
  transactionCount: number;
}

function Change({ pct, goodWhenDown }: { pct: number | null; goodWhenDown?: boolean }) {
  if (pct === null) return <span className="text-xs text-[#7B8399]">no data last month</span>;
  const up = pct > 0;
  const good = goodWhenDown ? !up : up;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center text-xs font-medium ${good ? 'text-[#1A7A4A]' : 'text-[#C0293E]'}`}>
      <Icon size={14} />
      {Math.abs(pct)}% vs last month
    </span>
  );
}

/** Month in review: totals against last month, what moved, and the biggest purchases. */
export default function ReviewPage() {
  const formatINR = useFormatINR();
  const [month, setMonth] = useState(toMonthString());
  const [data, setData] = useState<MonthReview | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .get('/insights/month-review', { params: { month } })
      .then((res) => !cancelled && (setData(res.data), setError(false)))
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [month]);

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0D1B3E]">Month in review</h1>
          <p className="text-sm text-[#7B8399] mt-1">How this month compares with the last one</p>
        </div>
        <Input id="review-month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-40" />
      </div>

      {error ? (
        <div className="card p-8 text-center text-sm text-[#7B8399]">Could not load the review.</div>
      ) : !data || data.month !== month ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="card p-4">
              <p className="text-xs text-[#7B8399] uppercase tracking-wide">Spent</p>
              <p className="text-2xl font-bold text-[#C0293E] mt-1">{formatINR(data.spent)}</p>
              <Change pct={data.spentChangePct} goodWhenDown />
            </div>
            <div className="card p-4">
              <p className="text-xs text-[#7B8399] uppercase tracking-wide">Income</p>
              <p className="text-2xl font-bold text-[#1A7A4A] mt-1">{formatINR(data.income)}</p>
              <Change pct={data.incomeChangePct} />
            </div>
            <div className="card p-4">
              <p className="text-xs text-[#7B8399] uppercase tracking-wide">Saved</p>
              <p className="text-2xl font-bold mt-1" style={{ color: data.net >= 0 ? '#1A7A4A' : '#C0293E' }}>
                {data.net < 0 ? '-' : ''}
                {formatINR(Math.abs(data.net))}
              </p>
              <p className="text-xs text-[#7B8399]">
                {data.savingsRate === null ? 'no income recorded' : `${data.savingsRate}% of income`}
              </p>
            </div>
          </div>

          {(data.biggestUp || data.biggestDown) && (
            <div className="card p-4 text-sm text-[#0D1B3E] space-y-1">
              {data.biggestUp && (
                <p>
                  <strong>{data.biggestUp.name}</strong> went up the most: {formatINR(data.biggestUp.spent)}, {formatINR(data.biggestUp.change)} more than last month.
                </p>
              )}
              {data.biggestDown && (
                <p>
                  <strong>{data.biggestDown.name}</strong> dropped the most: {formatINR(data.biggestDown.spent)}, {formatINR(Math.abs(data.biggestDown.change))} less than last month.
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="card p-4">
              <h2 className="text-sm font-semibold text-[#0D1B3E] mb-3">Top categories</h2>
              <div className="space-y-2">
                {data.topCategories.map((c) => (
                  <div key={c.categoryId} className="flex items-center justify-between text-sm">
                    <span className="text-[#0D1B3E]">{c.name}</span>
                    <span className="text-right">
                      <span className="font-semibold text-[#0D1B3E]">{formatINR(c.spent)}</span>
                      {c.changePct !== null && (
                        <span className={`ml-2 text-xs ${c.change > 0 ? 'text-[#C0293E]' : 'text-[#1A7A4A]'}`}>
                          {c.change > 0 ? '+' : ''}
                          {c.changePct}%
                        </span>
                      )}
                    </span>
                  </div>
                ))}
                {data.topCategories.length === 0 && <p className="text-xs text-[#7B8399]">No spending this month.</p>}
              </div>
            </div>
            <div className="card p-4">
              <h2 className="text-sm font-semibold text-[#0D1B3E] mb-3">Biggest purchases</h2>
              <div className="space-y-2">
                {data.biggest.map((b) => (
                  <div key={b.id} className="flex items-center justify-between text-sm">
                    <span className="min-w-0">
                      <span className="block truncate text-[#0D1B3E]">{b.merchant}</span>
                      <span className="text-xs text-[#7B8399]">
                        {formatDate(b.date)} · {b.category}
                      </span>
                    </span>
                    <span className="font-semibold text-[#0D1B3E]">{formatINR(b.amount)}</span>
                  </div>
                ))}
                {data.biggest.length === 0 && <p className="text-xs text-[#7B8399]">No purchases this month.</p>}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
