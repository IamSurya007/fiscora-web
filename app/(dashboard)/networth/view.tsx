'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { ChartTable } from '@/components/charts/parts';
import PageHeader from '@/components/layout/PageHeader';
import NetWorthChange from '@/components/networth/NetWorthChange';
import Amount, { HeroAmount } from '@/components/ui/Amount';
import { Row, Rows, SectionCard } from '@/components/ui/Card';
import { Segmented } from '@/components/ui/Choice';
import ProgressBar from '@/components/ui/ProgressBar';
import { Async, RowsSkeleton, Skeleton, StatsSkeleton } from '@/components/ui/States';
import { useFormatINR, useHideAmounts } from '@/context/HideAmountsContext';
import { shortDay } from '@/lib/dates';
import { ASSET_TYPES, LIABILITY_TYPES, type NetWorth, type NetWorthLine, type NetWorthPoint } from '@/lib/networth';
import { useGet } from '@/lib/useGet';

const NetWorthChart = dynamic(() => import('@/components/networth/NetWorthChart'), {
  ssr: false,
  // Recharts is heavy; reserve the chart's height while it loads.
  loading: () => <Skeleton className="h-60 w-full" />,
});

const RANGES = [
  { value: '30', label: '1M' },
  { value: '90', label: '3M' },
  { value: '180', label: '6M' },
  { value: '365', label: '1Y' },
] as const;

export default function NetWorthView() {
  const formatINR = useFormatINR();
  const [days, setDays] = useState<(typeof RANGES)[number]['value']>('365');
  const current = useGet<NetWorth>('/networth');
  const history = useGet<NetWorthPoint[]>('/networth/history', { days });
  const points = Array.isArray(history.data) ? history.data : [];

  return (
    <>
      <PageHeader title="Net worth" />
      <div className="space-y-3 md:space-y-4">
        <section aria-label="Net worth" className="card">
          <Async query={current} what="your net worth" skeleton={<div className="pt-4"><StatsSkeleton stats={0} /></div>}>
            {(data) => (
              <div className="px-4 pt-4">
                <p className="text-caption text-text-secondary">What you own minus what you owe</p>
                <HeroAmount value={data.netWorth} />
                <NetWorthChange history={points} />
              </div>
            )}
          </Async>
          <div className="p-4">
            <Segmented label="Range" options={RANGES} value={days} onChange={setDays} className="mb-4 max-w-72" />
            <Async query={history} what="your trend" skeleton={<Skeleton className="h-60 w-full" />}>
              {() =>
                points.length < 2 ? (
                  <p className="py-12 text-center text-text-secondary">Your trend appears after a few nightly snapshots.</p>
                ) : (
                  <>
                    <NetWorthChart points={points} />
                    <ChartTable
                      head={['Date', 'Net worth']}
                      rows={[...points].reverse().map((p) => [shortDay(p.date), formatINR(p.netWorth)])}
                    />
                  </>
                )
              }
            </Async>
          </div>
        </section>

        {current.error === undefined && (
          <div className="grid grid-cols-1 items-start gap-3 md:gap-4 lg:grid-cols-2">
            {current.data ? (
              <Sides data={current.data} />
            ) : (
              [0, 1].map((i) => (
                <div key={i} className="card pt-11">
                  <RowsSkeleton rows={3} />
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </>
  );
}

function Sides({ data }: { data: NetWorth }) {
  const { byType, accounts, investments, loans } = data.breakdown;
  const on = (side: NetWorthLine['side']) => (l: NetWorthLine) => l.side === side;
  return (
    <>
      <Side
        title="Assets"
        total={data.assets}
        types={ASSET_TYPES.map((t) => ({ label: t.label, value: byType[t.key] }))}
        lines={[...accounts.filter(on('asset')), ...investments, ...loans.filter(on('asset'))]}
      />
      <Side
        title="Liabilities"
        total={data.liabilities}
        types={LIABILITY_TYPES.map((t) => ({ label: t.label, value: byType[t.key] }))}
        lines={[...accounts.filter(on('liability')), ...loans.filter(on('liability'))]}
      />
    </>
  );
}

function Side({ title, total, types, lines }: { title: string; total: number; types: { label: string; value: number }[]; lines: NetWorthLine[] }) {
  const { hidden } = useHideAmounts();
  const shown = types.filter((t) => t.value !== 0);
  return (
    <SectionCard title={title} action={<Amount value={total} className="text-stat text-navy" />}>
      {shown.length === 0 ? (
        <p className="px-4 pb-4 pt-1 text-text-secondary">{title === 'Assets' ? 'Nothing here yet.' : 'You owe nothing.'}</p>
      ) : (
        <ul className="space-y-3 px-4 pb-4 pt-1">
          {shown.map((t) => (
            <li key={t.label}>
              <div className="mb-1.5 flex flex-wrap justify-between gap-x-3">
                <span>{t.label}</span>
                <Amount value={t.value} className="font-medium" />
              </div>
              <ProgressBar label={`${t.label}, share of ${title.toLowerCase()}`} value={total > 0 ? (t.value / total) * 100 : 0} hideValue={hidden} />
            </li>
          ))}
        </ul>
      )}
      {lines.length > 0 && (
        <Rows plain className="border-t border-border-light">
          {lines.map((l) => (
            <Row key={`${l.type}-${l.id}`} title={l.name} value={<Amount value={l.value} />} />
          ))}
        </Rows>
      )}
    </SectionCard>
  );
}
