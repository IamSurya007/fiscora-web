'use client';

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFormatINR, useHideAmounts } from '@/context/HideAmountsContext';
import { shortDate, type NetWorthPoint } from '@/lib/networth';

interface Props {
  points: NetWorthPoint[];
  height?: number;
  /** Compact sparkline: no axes, grid or tooltip. */
  compact?: boolean;
}

const compactINR = (v: number) => {
  const abs = Math.abs(v);
  const sign = v < 0 ? '-' : '';
  if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(1)}Cr`;
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(1)}L`;
  if (abs >= 1e3) return `${sign}₹${(abs / 1e3).toFixed(0)}k`;
  return `${sign}₹${abs.toFixed(0)}`;
};

export default function NetWorthChart({ points, height = 280, compact = false }: Props) {
  const formatINR = useFormatINR();
  const { hidden } = useHideAmounts();
  if (points.length < 2) return null;
  const up = points[points.length - 1].netWorth >= points[0].netWorth;
  const color = up ? '#1A7A4A' : '#C0293E';
  const gradientId = compact ? 'nw-fill-compact' : 'nw-fill';

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={compact ? { top: 4, right: 0, bottom: 0, left: 0 } : { top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.25} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          {!compact && <CartesianGrid stroke="#E4E7EF" strokeDasharray="3 3" vertical={false} />}
          {!compact && (
            <XAxis
              dataKey="date"
              tickFormatter={shortDate}
              tick={{ fontSize: 11, fill: '#7B8399' }}
              tickLine={false}
              axisLine={false}
              minTickGap={32}
            />
          )}
          {!compact && (
            <YAxis
              tickFormatter={hidden ? () => '••••' : compactINR}
              tick={{ fontSize: 11, fill: '#7B8399' }}
              tickLine={false}
              axisLine={false}
              width={64}
              domain={['auto', 'auto']}
            />
          )}
          {!compact && (
            <Tooltip
              formatter={(v) => [formatINR(Number(v)), 'Net worth']}
              labelFormatter={(l) => shortDate(String(l))}
              contentStyle={{ borderRadius: 10, border: '1px solid #E4E7EF', fontSize: 12 }}
            />
          )}
          <Area
            type="monotone"
            dataKey="netWorth"
            stroke={color}
            strokeWidth={2}
            fill={`url(#${gradientId})`}
            dot={false}
            isAnimationActive={!compact}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
