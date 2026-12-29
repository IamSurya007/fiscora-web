'use client';

import clsx from 'clsx';
import type { CSSProperties } from 'react';
import { useHideAmounts } from '@/context/HideAmountsContext';
import { formatINR, HIDDEN_AMOUNT } from '@/lib/formatters';

interface AmountProps {
  value: number;
  /** Put "+" before money in. */
  plus?: boolean;
  className?: string;
}

/** Rupees, or dots with "Amount hidden" for screen readers when amounts are hidden. */
export default function Amount({ value, plus, className }: AmountProps) {
  const { hidden } = useHideAmounts();
  return (
    <span className={clsx('tnum', className)}>
      {hidden ? (
        <>
          <span aria-hidden>{HIDDEN_AMOUNT}</span>
          <span className="sr-only">Amount hidden</span>
        </>
      ) : (
        `${plus ? '+' : ''}${formatINR(value)}`
      )}
    </span>
  );
}

/**
 * A main number that shrinks a little before it would not fit. Numbers side by
 * side get each other's values in [beside], so that they stay the same size.
 */
export function HeroAmount({ value, plus, size = 'hero', beside = [], className }: AmountProps & { size?: 'hero' | 'title' | 'stat'; beside?: number[] }) {
  const { hidden } = useHideAmounts();
  const chars = Math.max(...[value, ...beside].map((v) => formatINR(v, { hidden }).length)) + (plus ? 1 : 0);
  const rem = { hero: '2rem', title: '1.375rem', stat: '0.9375rem' }[size];
  return (
    <span className="fit block min-w-0" style={{ '--chars': chars, '--fit-size': rem } as CSSProperties}>
      <Amount value={value} plus={plus} className={clsx('block', { hero: 'text-hero', title: 'text-title', stat: 'text-stat' }[size], className)} />
    </span>
  );
}

/** Text for aria-labels, which cannot hold two versions of an amount. */
export function useSpokenAmount(): (value: number) => string {
  const { hidden } = useHideAmounts();
  return (value) => (hidden ? 'amount hidden' : formatINR(value));
}
