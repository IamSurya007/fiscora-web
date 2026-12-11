'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import clsx from 'clsx';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { useFormatINR } from '@/context/HideAmountsContext';
import {
  ASSET_TYPES,
  LIABILITY_TYPES,
  type NetWorth,
  type NetWorthLine,
  type NetWorthPoint,
} from '@/lib/networth';
import { Skeleton, SkeletonCard } from '@/components/ui/Skeleton';

const NetWorthChart = dynamic(() => import('@/components/networth/NetWorthChart'), {
  ssr: false,
  // Recharts is heavy; reserve the chart's height while it loads.
  loading: () => <div style={{ height: 280 }} aria-hidden="true" />,
});

const RANGES = [
  { days: 30, label: '1M' },
  { days: 90, label: '3M' },
  { days: 180, label: '6M' },
  { days: 365, label: '1Y' },
];

export default function NetWorthPage() {
  const [current, setCurrent] = useState<NetWorth | null>(null);
  const [history, setHistory] = useState<NetWorthPoint[]>([]);
  const [days, setDays] = useState(365);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);

  useEffect(() => {
    api
      .get<NetWorth>('/networth')
      .then((r) => setCurrent(r.data))
      .catch(() => toast.error('Failed to load net worth'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .get<NetWorthPoint[]>('/networth/history', { params: { days } })
      .then((r) => {
        if (!cancelled) setHistory(Array.isArray(r.data) ? r.data : []);
      })
      .catch(() => {
        if (!cancelled) toast.error('Failed to load net worth history');
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [days]);

  const b = current?.breakdown;
  const assetLines: NetWorthLine[] = b
    ? [...b.accounts.filter((l) => l.side === 'asset'), ...b.investments, ...b.loans.filter((l) => l.side === 'asset')]
    : [];
  const liabilityLines: NetWorthLine[] = b
    ? [...b.accounts.filter((l) => l.side === 'liability'), ...b.loans.filter((l) => l.side === 'liability')]
    : [];

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h1 className="text-2xl font-bold text-[#0D1B3E]">Net worth</h1>
        <p className="text-sm text-[#7B8399] mt-1">
          What you own minus what you owe. A snapshot is saved every night.
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => <SkeletonCard key={i} lines={1} />)}
        </div>
      ) : current ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Stat label="Net worth" value={current.netWorth} tone={current.netWorth >= 0 ? 'navy' : 'red'} />
          <Stat label="Assets" value={current.assets} tone="green" />
          <Stat label="Liabilities" value={current.liabilities} tone="red" />
        </div>
      ) : null}

      <div className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-[#0D1B3E]">Trend</h2>
          <div className="flex gap-1 bg-[#F0F2F6] rounded-lg p-1">
            {RANGES.map((r) => (
              <button
                key={r.days}
                onClick={() => {
                  if (r.days === days) return;
                  setHistoryLoading(true);
                  setDays(r.days);
                }}
                className={clsx(
                  'px-2.5 py-1 text-xs font-medium rounded-md transition-colors',
                  days === r.days ? 'bg-white text-[#0D1B3E] shadow-sm' : 'text-[#7B8399] hover:text-[#0D1B3E]'
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
        {historyLoading ? (
          <Skeleton className="h-[280px] w-full" />
        ) : history.length >= 2 ? (
          <NetWorthChart points={history} />
        ) : (
          <p className="text-sm text-[#7B8399] py-16 text-center">
            Your trend appears after a few nightly snapshots.
          </p>
        )}
      </div>

      {b && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <BreakdownCard
            title="Assets"
            total={current!.assets}
            types={ASSET_TYPES.map((t) => ({ label: t.label, value: b.byType[t.key] }))}
            lines={assetLines}
            tone="green"
          />
          <BreakdownCard
            title="Liabilities"
            total={current!.liabilities}
            types={LIABILITY_TYPES.map((t) => ({ label: t.label, value: b.byType[t.key] }))}
            lines={liabilityLines}
            tone="red"
          />
        </div>
      )}
    </div>
  );
}

const toneClass = { navy: 'text-[#0D1B3E]', green: 'text-[#1A7A4A]', red: 'text-[#C0293E]' } as const;

function Stat({ label, value, tone }: { label: string; value: number; tone: keyof typeof toneClass }) {
  const formatINR = useFormatINR();
  return (
    <div className="card p-5">
      <p className="text-xs text-[#7B8399] mb-1">{label}</p>
      <p className={clsx('text-2xl font-bold', toneClass[tone])}>{formatINR(value)}</p>
    </div>
  );
}

function BreakdownCard({
  title,
  total,
  types,
  lines,
  tone,
}: {
  title: string;
  total: number;
  types: { label: string; value: number }[];
  lines: NetWorthLine[];
  tone: 'green' | 'red';
}) {
  const formatINR = useFormatINR();
  const shown = types.filter((t) => t.value !== 0);
  const bar = tone === 'green' ? 'bg-[#1A7A4A]' : 'bg-[#C0293E]';
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold text-[#0D1B3E]">{title}</h2>
        <span className={clsx('text-sm font-semibold', toneClass[tone])}>{formatINR(total)}</span>
      </div>
      {shown.length === 0 ? (
        <p className="text-sm text-[#7B8399]">None</p>
      ) : (
        <div className="space-y-3 mb-5">
          {shown.map((t) => (
            <div key={t.label}>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#7B8399]">{t.label}</span>
                <span className="font-medium text-[#0D1B3E]">{formatINR(t.value)}</span>
              </div>
              <div className="h-1.5 rounded-full bg-[#F0F2F6] overflow-hidden">
                <div
                  className={clsx('h-full rounded-full', bar)}
                  style={{ width: `${total > 0 ? Math.min(100, Math.max(0, (t.value / total) * 100)) : 0}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
      {lines.length > 0 && (
        <ul className="divide-y divide-[#E4E7EF] border-t border-[#E4E7EF]">
          {lines.map((l) => (
            <li key={`${l.type}-${l.id}`} className="flex justify-between py-2.5 text-sm">
              <span className="text-[#0D1B3E] truncate pr-3">{l.name}</span>
              <span className="font-medium text-[#0D1B3E] whitespace-nowrap">{formatINR(l.value)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
