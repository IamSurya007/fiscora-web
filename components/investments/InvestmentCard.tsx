'use client';

import clsx from 'clsx';
import { CalendarDays, Lock, Package, TrendingUp } from 'lucide-react';
import Amount, { useSpokenAmount } from '@/components/ui/Amount';
import Button from '@/components/ui/Button';
import { RowIcon } from '@/components/ui/Card';
import ProgressBar from '@/components/ui/ProgressBar';
import { investmentCard, investmentTitle, isMonthly, typeName, type InvestmentCard as Card } from '@/lib/investments';
import type { Investment } from '@/types';

export function InvestmentIcon({ inv }: { inv: Investment }) {
  const Icon = inv.type === 'SIP' || inv.type === 'MF' ? TrendingUp : inv.type === 'RD' ? CalendarDays : inv.type === 'OTHER' ? Package : Lock;
  return (
    <RowIcon>
      <Icon size={18} />
    </RowIcon>
  );
}

/** "SIP", "Fixed deposit, SBI" */
export const investmentCaption = (inv: Investment) =>
  [typeName(inv.type), inv.institution && inv.institution !== investmentTitle(inv) && inv.institution].filter(Boolean).join(', ');

const Extra = ({ extra: e }: { extra: NonNullable<Card['extra']> }) => (
  <span>
    {e.before} <Amount value={e.amount} /> {e.after}
    {e.on !== undefined && <>on <Amount value={e.on} /></>}
  </span>
);

export default function InvestmentCard({ inv, onOpen, onValue }: { inv: Investment; onOpen: () => void; onValue: () => void }) {
  const spoken = useSpokenAmount();
  const c = investmentCard(inv);
  const title = investmentTitle(inv);
  const e = c.extra;
  const label = [
    title,
    investmentCaption(inv),
    c.word === 'current value' ? `current value ${spoken(c.amount)}` : `${spoken(c.amount)} ${c.word}`,
    c.progress && c.progress.charAt(0).toLowerCase() + c.progress.slice(1),
    c.soon,
    e && [e.before, spoken(e.amount), e.after, e.on !== undefined && `on ${spoken(e.on)}`].filter(Boolean).join(' '),
    c.note,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <li className="card relative p-4 transition-colors duration-[120ms] hover:bg-row-hover">
      <button type="button" onClick={onOpen} aria-label={label} className="absolute inset-0 rounded-card focus-visible:outline-offset-0" />
      <div aria-hidden className="pointer-events-none">
        <div className="flex gap-3">
          <InvestmentIcon inv={inv} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-stat font-medium!">{title}</p>
            <p className="truncate text-caption text-text-secondary">{investmentCaption(inv)}</p>
          </div>
          <div className="shrink-0 text-right">
            <Amount value={c.amount} className="block text-heading" />
            <p className="text-caption text-text-secondary">{c.word}</p>
          </div>
        </div>
        {/* Time, not money, so it stays when amounts are hidden. */}
        {c.bar !== undefined && <ProgressBar className="mt-3" label={isMonthly(inv) ? 'Months so far' : 'Time so far'} value={c.bar} />}
        {(c.soon || c.progress || e) && (
          <div className="mt-2 flex flex-wrap justify-between gap-x-3 text-caption text-text-secondary">
            {(c.soon || c.progress) && (
              <span className={clsx(c.soon && 'font-medium text-navy')}>{c.soon ?? c.progress}</span>
            )}
            {e && <Extra extra={e} />}
          </div>
        )}
      </div>
      {(c.note || c.value === 'add') && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <p aria-hidden className="pointer-events-none min-w-0 flex-1 text-caption text-text-secondary">{c.note}</p>
          {c.value === 'add' && !c.matured && (
            <Button type="button" size="sm" variant="secondary" onClick={onValue} aria-label={`Add value: ${title}`} className="relative">
              Add value
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
