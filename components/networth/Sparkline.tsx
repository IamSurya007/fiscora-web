import type { NetWorthPoint } from '@/lib/networth';

/** A bare line of the trend; the numbers next to it carry the meaning. */
export default function Sparkline({ points }: { points: NetWorthPoint[] }) {
  if (points.length < 2) return null;
  const values = points.map((p) => p.netWorth);
  const low = Math.min(...values);
  const span = Math.max(...values) - low;
  const at = (v: number, i: number) =>
    `${((i / (values.length - 1)) * 100).toFixed(2)},${(span ? 38 - ((v - low) / span) * 36 : 20).toFixed(2)}`;
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden className="block h-12 w-full overflow-visible">
      <polyline
        points={values.map(at).join(' ')}
        fill="none"
        stroke="var(--color-navy)"
        strokeWidth={1.75}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
