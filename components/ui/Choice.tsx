'use client';

import clsx from 'clsx';
import type { ButtonHTMLAttributes, KeyboardEvent } from 'react';

/** Moves between radios with the arrow keys, as a native radio group does. */
export function onRadioKeys<T>(e: KeyboardEvent<HTMLElement>, values: readonly T[], value: T | undefined, onChange: (v: T) => void) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!step) return;
  e.preventDefault();
  const i = value === undefined ? -1 : values.indexOf(value);
  const next = (i + step + values.length) % values.length;
  onChange(values[next]);
  e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
}

/** Two or three choices of one thing. */
export function Segmented<T extends string>({
  label, options, value, onChange, className, disabled,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={(e) => !disabled && onRadioKeys(e, options.map((o) => o.value), value, onChange)}
      className={clsx('grid h-9 auto-cols-fr grid-flow-col rounded-full bg-border-light p-0.5', className)}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={clsx(
              'tap truncate rounded-full px-3 text-meta transition-colors duration-[120ms] disabled:cursor-not-allowed',
              on ? 'bg-card font-semibold text-navy' : 'font-medium text-text-secondary hover:text-navy',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** An on/off filter. */
export function Chip({ on, onCard, className, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { on: boolean; onCard?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={clsx(
        'tap inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-meta font-medium whitespace-nowrap transition-colors duration-[120ms]',
        on ? 'bg-navy text-white' : onCard ? 'bg-input-fill text-navy' : 'bg-card text-navy',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
