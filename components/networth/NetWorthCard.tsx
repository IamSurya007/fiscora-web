'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { Scale, ChevronRight } from 'lucide-react';
import api from '@/lib/api';
import { useFormatINR } from '@/context/HideAmountsContext';
import { shortDate, type NetWorth, type NetWorthPoint } from '@/lib/networth';
import { SkeletonCard } from '@/components/ui/Skeleton';

const NetWorthChart = dynamic(() => import('./NetWorthChart'), {
  ssr: false,
  // Recharts is heavy; reserve the chart's height while it loads.
  loading: () => <div style={{ height: 56 }} aria-hidden="true" />,
});

export default function NetWorthCard() {
  const formatINR = useFormatINR();
  const [current, setCurrent] = useState<NetWorth | null>(null);
  const [history, setHistory] = useState<NetWorthPoint[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [cur, hist] = await Promise.allSettled([
        api.get<NetWorth>('/networth'),
        api.get<NetWorthPoint[]>('/networth/history', { params: { days: 90 } }),
      ]);
      if (cancelled) return;
      if (cur.status === 'fulfilled') setCurrent(cur.value.data);
      if (hist.status === 'fulfilled' && Array.isArray(hist.value.data)) setHistory(hist.value.data);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) return <SkeletonCard lines={2} />;
  if (!current) return null;

  const change = history.length >= 2 ? history[history.length - 1].netWorth - history[0].netWorth : null;

  return (
    <Link href="/networth" className="card p-5 flex flex-col sm:flex-row sm:items-center gap-4 group">
      <div className="flex items-center gap-4 flex-1 min-w-0">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-[#0D1B3E]/10 flex-shrink-0">
          <Scale size={20} className="text-[#0D1B3E]" />
        </div>
        <div className="min-w-0">
          <p className="text-xs text-[#7B8399] mb-1">Net worth</p>
          <p className={`text-2xl font-bold ${current.netWorth >= 0 ? 'text-[#0D1B3E]' : 'text-[#C0293E]'}`}>
            {formatINR(current.netWorth)}
          </p>
          <p className="text-xs text-[#7B8399] mt-1">
            Assets {formatINR(current.assets)} · Liabilities {formatINR(current.liabilities)}
            {change !== null && (
              <span className={change >= 0 ? 'text-[#1A7A4A]' : 'text-[#C0293E]'}>
                {' '}· {change >= 0 ? '+' : '−'}
                {formatINR(Math.abs(change))} since {shortDate(history[0].date)}
              </span>
            )}
          </p>
        </div>
      </div>
      {history.length >= 2 && (
        <div className="w-full sm:w-48 flex-shrink-0">
          <NetWorthChart points={history} height={56} compact />
        </div>
      )}
      <ChevronRight size={18} className="hidden sm:block text-[#7B8399] group-hover:text-[#3D7FE8] transition-colors" />
    </Link>
  );
}
