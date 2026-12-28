import Amount from '@/components/ui/Amount';
import { shortDay } from '@/lib/dates';
import type { NetWorthPoint } from '@/lib/networth';

/** "Up ₹12,000 since 28 Sept" over the points shown; nothing without two of them. */
export default function NetWorthChange({ history }: { history: NetWorthPoint[] }) {
  if (history.length < 2) return null;
  const change = history[history.length - 1].netWorth - history[0].netWorth;
  const since = shortDay(history[0].date);
  if (Math.round(change * 100) === 0) return <p className="text-meta text-text-secondary">No change since {since}</p>;
  return (
    <p className="text-meta text-text-secondary">
      {change > 0 ? 'Up' : 'Down'} <Amount value={Math.abs(change)} /> since {since}
    </p>
  );
}
