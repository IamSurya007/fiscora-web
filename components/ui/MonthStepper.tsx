'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { istMonth } from '@/lib/dates';
import { monthLabel, shiftMonth } from '@/lib/review';
import { IconButton } from './Button';

/** Previous month, a month picker that reads "December 2026", next month. */
export default function MonthStepper({
  month, onChange, allowFuture, id,
}: {
  month: string;
  onChange: (month: string) => void;
  /** Budgets can be planned ahead; everything else stops at this month. */
  allowFuture?: boolean;
  id?: string;
}) {
  const max = allowFuture ? undefined : istMonth();
  return (
    <div className="inline-flex items-center pointer-coarse:gap-[4px]">
      <IconButton label="Previous month" onClick={() => onChange(shiftMonth(month, -1))}>
        <ChevronLeft size={18} aria-hidden />
      </IconButton>
      <label className="relative inline-flex h-9 min-w-30 items-center justify-center rounded-full px-[8px] font-medium has-focus-visible:outline-2 has-focus-visible:outline-link">
        <span aria-live="polite">{monthLabel(month)}</span>
        <input
          id={id}
          type="month"
          aria-label="Month"
          value={month}
          max={max}
          onClick={(e) => {
            try {
              e.currentTarget.showPicker();
            } catch {
              // No picker in this browser: the field can still be typed in.
            }
          }}
          onChange={(e) => {
            // Clearing the field gives an empty value: keep the month shown.
            const next = e.target.value;
            if (/^\d{4}-(0[1-9]|1[0-2])$/.test(next) && next >= '2000-01' && (!max || next <= max)) onChange(next);
          }}
          className="absolute inset-0 w-full cursor-pointer opacity-0 pointer-coarse:-top-1 pointer-coarse:h-11"
        />
      </label>
      <IconButton label="Next month" disabled={!!max && month >= max} onClick={() => onChange(shiftMonth(month, 1))}>
        <ChevronRight size={18} aria-hidden />
      </IconButton>
    </div>
  );
}
