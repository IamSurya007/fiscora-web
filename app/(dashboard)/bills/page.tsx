'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatDate, daysRemaining } from '@/lib/formatters';
import { useFormatINR } from '@/context/HideAmountsContext';
import { CalendarClock, CreditCard, Landmark, RefreshCw } from 'lucide-react';

interface UpcomingBill {
  kind: 'recurring' | 'card' | 'loan';
  name: string;
  amount: number;
  dueDate: string;
  cadence?: string;
}

const icons = { recurring: RefreshCw, card: CreditCard, loan: Landmark };
const kindLabel = { recurring: 'Recurring', card: 'Card bill', loan: 'Loan due' };

/**
 * Everything expected in the next 45 days: subscriptions and other recurring
 * charges detected from history, credit card bills (from each card's due day)
 * and loan due dates.
 */
export default function BillsPage() {
  const formatINR = useFormatINR();
  const [bills, setBills] = useState<UpcomingBill[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    api
      .get('/bills/upcoming', { params: { days: 45 } })
      .then((res) => setBills(Array.isArray(res.data) ? res.data : []))
      .catch(() => setError(true));
  }, []);

  const total = (bills ?? []).reduce((s, b) => s + b.amount, 0);

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h1 className="text-2xl font-bold text-[#0D1B3E]">Upcoming bills</h1>
        <p className="text-sm text-[#7B8399] mt-1">
          {bills && bills.length > 0
            ? `${formatINR(total)} due in the next 45 days`
            : 'Subscriptions, card bills and loan dues for the next 45 days'}
        </p>
      </div>

      {error ? (
        <div className="card p-8 text-center text-sm text-[#7B8399]">Could not load bills. Please try again.</div>
      ) : bills === null ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : bills.length === 0 ? (
        <div className="card p-12 flex flex-col items-center text-center">
          <CalendarClock size={36} className="text-[#E4E7EF] mb-3" />
          <p className="text-sm font-medium text-[#7B8399]">Nothing due in the next 45 days</p>
          <p className="text-xs text-[#7B8399]/70 mt-1 max-w-sm">
            Recurring payments appear once Fiscora has seen them a few times. Add a payment due day to your
            credit cards on the Accounts page to see card bills here.
          </p>
        </div>
      ) : (
        <div className="card divide-y divide-[#E4E7EF]">
          {bills.map((b, i) => {
            const Icon = icons[b.kind] ?? RefreshCw;
            const days = daysRemaining(b.dueDate);
            return (
              <div key={`${b.kind}-${b.name}-${b.dueDate}-${i}`} className="flex items-center gap-4 p-4">
                <div className="w-10 h-10 rounded-xl bg-[#3D7FE8]/10 flex items-center justify-center flex-shrink-0">
                  <Icon size={18} className="text-[#3D7FE8]" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[#0D1B3E] truncate">{b.name}</p>
                  <p className="text-xs text-[#7B8399]">
                    {formatDate(b.dueDate)} · {kindLabel[b.kind]}
                    {b.cadence ? ` · ${b.cadence}` : ''}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-[#0D1B3E]">{formatINR(b.amount)}</p>
                  <p className={`text-xs ${days <= 3 ? 'text-[#C0293E] font-medium' : 'text-[#7B8399]'}`}>
                    {days <= 0 ? 'Due today' : `in ${days} day${days === 1 ? '' : 's'}`}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
