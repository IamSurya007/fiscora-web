'use client';

import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartTip, tick } from '@/components/charts/parts';
import { useFormatINR, useHideAmounts } from '@/context/HideAmountsContext';
import { compactINR, monthLabel, type MonthReview } from '@/lib/review';

const SPEND = 'var(--color-accent)';
const INCOME = 'var(--color-income-green)';
const GRID = 'var(--color-border-light)';
const INK = 'var(--color-text-secondary)';

function useAxis() {
  const { hidden } = useHideAmounts();
  return {
    tickFormatter: hidden ? () => '••' : compactINR,
    tick,
    tickLine: false,
    axisLine: false,
    width: 48,
    tickCount: 4,
  } as const;
}

/** Spending on each day of the month, with the daily average. */
export function DailySpendChart({ review }: { review: MonthReview }) {
  const formatINR = useFormatINR();
  const axis = useAxis();
  const name = monthLabel(review.month, 'short');
  return (
    <div style={{ width: '100%', height: 220 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={review.daily} margin={{ top: 20, right: 4, bottom: 0, left: 0 }} barCategoryGap={2} accessibilityLayer>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="day" tick={tick} tickLine={false} axisLine={{ stroke: GRID }} ticks={[1, 5, 10, 15, 20, 25, review.daysInMonth]} interval={0} />
          <YAxis {...axis} />
          <Tooltip
            cursor={{ fill: 'var(--color-active-nav)' }}
            content={({ active, payload }) => {
              const d = payload?.[0]?.payload as { day: number; spent: number } | undefined;
              return active && d ? <ChartTip title={`${d.day} ${name}`} rows={[{ color: SPEND, label: 'spent', value: formatINR(d.spent) }]} /> : null;
            }}
          />
          <Bar dataKey="spent" fill={SPEND} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
          {review.dailyAverage > 0 && (
            <ReferenceLine
              y={review.dailyAverage}
              stroke={INK}
              strokeWidth={1.5}
              strokeDasharray="6 4"
              label={{ value: `Average ${formatINR(Math.round(review.dailyAverage))} a day`, position: 'insideTopRight', dy: -18, fontSize: 12, fill: INK }}
            />
          )}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Income and spending for the last six months. */
export function TrendChart({ review }: { review: MonthReview }) {
  const formatINR = useFormatINR();
  const axis = useAxis();
  return (
    <>
      <div className="mb-2 flex gap-4 text-caption text-text-secondary">
        {([['Income', INCOME], ['Spent', SPEND]] as const).map(([label, color]) => (
          <span key={label} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} /> {label}
          </span>
        ))}
      </div>
      <div style={{ width: '100%', height: 196 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={review.trend} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barGap={2} accessibilityLayer>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="month" tickFormatter={(m: string) => monthLabel(m, 'short')} tick={tick} tickLine={false} axisLine={{ stroke: GRID }} interval={0} />
            <YAxis {...axis} />
            <Tooltip
              cursor={{ fill: 'var(--color-active-nav)' }}
              content={({ active, payload }) => {
                const d = payload?.[0]?.payload as MonthReview['trend'][number] | undefined;
                return active && d ? (
                  <ChartTip
                    title={monthLabel(d.month)}
                    rows={[
                      { color: INCOME, label: 'income', value: formatINR(d.income) },
                      { color: SPEND, label: 'spent', value: formatINR(d.spent) },
                    ]}
                  />
                ) : null;
              }}
            />
            <Bar dataKey="income" fill={INCOME} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
            <Bar dataKey="spent" fill={SPEND} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}
