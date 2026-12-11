'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import Input from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { toMonthString } from '@/lib/formatters';
import { useFormatINR } from '@/context/HideAmountsContext';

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

type View = 'month' | 'year';

/** Indian financial year (April to March) containing `month` ("YYYY-MM"). */
function financialYear(month: string): { from: string; to: string; label: string } {
  const [y, m] = month.split('-').map(Number);
  const start = m >= 4 ? y : y - 1;
  return { from: `${start}-04`, to: `${start + 1}-03`, label: `FY ${start}-${String(start + 1).slice(2)}` };
}

function signedINR(n: number, formatINR: (amount: number) => string) {
  return `${n < 0 ? '-' : ''}${formatINR(Math.abs(n))}`;
}

function Row({
  label,
  value,
  strong,
  tone,
  indent,
}: {
  label: string;
  value: string;
  strong?: boolean;
  tone?: string;
  indent?: boolean;
}) {
  return (
    <tr className="border-b border-[#E4E7EF] last:border-0">
      <td className={`py-2 ${indent ? 'pl-4 text-[#7B8399]' : 'text-[#0D1B3E]'} ${strong ? 'font-semibold' : ''}`}>
        {label}
      </td>
      <td className={`py-2 text-right ${strong ? 'font-semibold' : ''}`} style={tone ? { color: tone } : undefined}>
        {value}
      </td>
    </tr>
  );
}

/** Business profit and loss: business-scope revenue and expenses, owner draws and what the business owes you. */
export default function BusinessPage() {
  const formatINR = useFormatINR();
  const [month, setMonth] = useState(toMonthString());
  const [view, setView] = useState<View>('month');
  const [data, setData] = useState<BusinessPnl | null>(null);
  const [error, setError] = useState(false);

  const fy = financialYear(month);
  const from = view === 'month' ? month : fy.from;
  const to = view === 'month' ? month : fy.to;

  useEffect(() => {
    let cancelled = false;
    api
      .get('/business/pnl', { params: from === to ? { month: from } : { from, to } })
      .then((res) => {
        if (!cancelled) {
          setData(res.data);
          setError(false);
        }
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [from, to]);

  const loaded = data && data.from === from && data.to === to;

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0D1B3E]">Business</h1>
          <p className="text-sm text-[#7B8399] mt-1">
            Profit and loss from transactions marked Business{view === 'year' ? ` · ${fy.label}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F4F6FA] p-1" role="radiogroup" aria-label="Period">
            {(['month', 'year'] as const).map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={view === v}
                onClick={() => setView(v)}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${
                  view === v ? 'bg-white shadow-sm text-[#0D1B3E]' : 'text-[#7B8399]'
                }`}
              >
                {v === 'month' ? 'Month' : 'Year'}
              </button>
            ))}
          </div>
          <Input
            id="business-month"
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="w-40"
          />
        </div>
      </div>

      {error ? (
        <div className="card p-8 text-center text-sm text-[#7B8399]">Could not load the business P&amp;L.</div>
      ) : !loaded ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="card p-4">
            <h2 className="text-sm font-semibold text-[#0D1B3E] mb-3">Profit &amp; loss</h2>
            <table className="w-full text-sm" aria-label="Profit and loss">
              <tbody>
                <Row label="Revenue" value={formatINR(data.revenue)} strong tone="#1A7A4A" />
                {data.expensesByCategory.map((c) => (
                  <Row key={c.categoryId} label={c.category} value={formatINR(c.total)} indent />
                ))}
                <Row label="Total expenses" value={formatINR(data.expenses)} strong tone="#C0293E" />
                <Row
                  label="Net profit"
                  value={signedINR(data.netProfit, formatINR)}
                  strong
                  tone={data.netProfit >= 0 ? '#1A7A4A' : '#C0293E'}
                />
              </tbody>
            </table>
            {data.revenue === 0 && data.expenses === 0 && (
              <p className="text-xs text-[#7B8399] mt-3">
                No business transactions in this period. Mark transactions as Business, or set an account to
                Business in Accounts.
              </p>
            )}
          </div>

          <div className="space-y-4">
            <div className="card p-4">
              <h2 className="text-sm font-semibold text-[#0D1B3E] mb-3">Between you and the business</h2>
              <table className="w-full text-sm">
                <tbody>
                  <Row label="Owner draws (business to personal accounts)" value={formatINR(data.ownerDraws)} />
                  <Row label="Owed to you by the business" value={formatINR(data.owedToYou)} strong />
                </tbody>
              </table>
              <p className="text-xs text-[#7B8399] mt-2">
                Owed to you counts business expenses you paid from a personal account.
              </p>
            </div>

            {view === 'year' && data.months.length > 0 && (
              <div className="card p-4">
                <h2 className="text-sm font-semibold text-[#0D1B3E] mb-3">By month</h2>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-[#7B8399]">
                      <th className="text-left font-medium pb-1">Month</th>
                      <th className="text-right font-medium pb-1">Revenue</th>
                      <th className="text-right font-medium pb-1">Expenses</th>
                      <th className="text-right font-medium pb-1">Net</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.months.map((m) => (
                      <tr key={m.month} className="border-t border-[#E4E7EF]">
                        <td className="py-1.5 text-[#0D1B3E]">{m.month}</td>
                        <td className="py-1.5 text-right">{formatINR(m.revenue)}</td>
                        <td className="py-1.5 text-right">{formatINR(m.expenses)}</td>
                        <td
                          className="py-1.5 text-right"
                          style={{ color: m.netProfit >= 0 ? '#1A7A4A' : '#C0293E' }}
                        >
                          {signedINR(m.netProfit, formatINR)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
