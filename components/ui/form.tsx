'use client';

import clsx from 'clsx';
import { ChevronDown } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import Button from './Button';
import { CancelButton } from './Modal';

/** What is wrong with a form, by field. Messages appear on Save and clear as their field changes. */
export function useErrors<K extends string>() {
  const [state, setState] = useState<{ errors: Partial<Record<K, string>>; check: number }>({ errors: {}, check: 0 });

  // After each failed check, the first field with a mistake gets the focus.
  useEffect(() => {
    if (state.check === 0) return;
    const dialog = [...document.querySelectorAll('[role="dialog"]')].at(-1);
    const field = dialog?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid]');
    const target = field?.matches('[data-invalid]') ? field.querySelector<HTMLElement>('button, a') : field;
    target?.scrollIntoView({ block: 'center' });
    target?.focus({ preventScroll: true });
  }, [state.check]);

  /** Shows these messages; true when there are none. */
  const check = useCallback((next: Partial<Record<K, string | undefined | false>>) => {
    const errors = Object.fromEntries(Object.entries(next).filter(([, v]) => v)) as Partial<Record<K, string>>;
    const ok = Object.keys(errors).length === 0;
    setState((s) => ({ errors, check: ok ? s.check : s.check + 1 }));
    return ok;
  }, []);

  const clear = useCallback((...keys: K[]) => {
    setState((s) => {
      if (!keys.some((k) => s.errors[k])) return s;
      const errors = { ...s.errors };
      for (const k of keys) delete errors[k];
      return { ...s, errors };
    });
  }, []);

  return { errors: state.errors, check, clear };
}

/** The fields most people never need. Opens by itself for a mistake inside it. */
export function MoreDetails({ open: startOpen = false, hasError, children }: { open?: boolean; hasError?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(startOpen);
  const shown = open || !!hasError;
  return (
    <div>
      <button
        type="button"
        aria-expanded={shown}
        onClick={() => setOpen(!shown)}
        className="tap -ml-2 inline-flex h-9 items-center gap-1 rounded-full px-2 text-meta font-medium text-link hover:bg-active-nav"
      >
        More details
        <ChevronDown size={16} aria-hidden className={clsx('transition-transform duration-200', shown && 'rotate-180')} />
      </button>
      {shown && <div className="mt-2 space-y-3.5">{children}</div>}
    </div>
  );
}

/** Cancel and Save. Save is never disabled for missing fields. */
export function FormFooter({ label, busy, failed, id }: { label: string; busy: boolean; failed: boolean; id?: string }) {
  return (
    <>
      <CancelButton disabled={busy} />
      <Button type="submit" loading={busy} id={id} className="min-w-24">
        {busy ? 'Saving' : failed ? 'Try again' : label}
      </Button>
    </>
  );
}

/** Red text at the very end of a form that edits something. */
export const DeleteButton = ({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) => (
  <div className="flex justify-center pt-2">
    <Button type="button" variant="danger-text" disabled={disabled} onClick={onClick}>
      {children}
    </Button>
  </div>
);

export const Pair = ({ wide, children }: { /** For a date with a time, which is cut off in half a phone. */ wide?: boolean; children: ReactNode }) => (
  <div className={`grid gap-3 ${wide ? 'grid-cols-[repeat(auto-fit,minmax(min(100%,12.5rem),1fr))]' : 'grid-cols-[repeat(auto-fit,minmax(min(100%,8.25rem),1fr))]'}`}>{children}</div>
);
