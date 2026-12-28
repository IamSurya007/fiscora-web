'use client';

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartTip, tick } from '@/components/charts/parts';
import { useFormatINR, useHideAmounts } from '@/context/HideAmountsContext';
import { shortDay } from '@/lib/dates';
import type { NetWorthPoint } from '@/lib/networth';
import { compactINR } from '@/lib/review';

export default function NetWorthChart({ points }: { points: NetWorthPoint[] }) {
  const formatINR = useFormatINR();
  const { hidden } = useHideAmounts();
  return (
    <div className="h-60">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} accessibilityLayer>
          <CartesianGrid stroke="var(--color-border-light)" vertical={false} />
          <XAxis dataKey="date" tickFormatter={(d: string) => shortDay(d)} tick={tick} tickLine={false} axisLine={false} minTickGap={32} />
          <YAxis tickFormatter={hidden ? () => '••' : compactINR} tick={tick} tickLine={false} axisLine={false} width={56} domain={['auto', 'auto']} />
          <Tooltip
            content={({ active, payload }) => {
              const p = payload?.[0]?.payload as NetWorthPoint | undefined;
              return active && p ? (
                <ChartTip title={shortDay(p.date)} rows={[{ color: 'var(--color-navy)', label: 'net worth', value: formatINR(p.netWorth) }]} />
              ) : null;
            }}
          />
          <Line type="linear" dataKey="netWorth" stroke="var(--color-navy)" strokeWidth={2} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
