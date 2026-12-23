'use client';

import { useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import clsx from 'clsx';
import { ArrowLeft } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import { MAX_PAISE } from '@/lib/sites/book';
import { formatRs, parseRupees } from '@/lib/sites/format';

// The shared Button and Input use colours that are too pale for reading in
// sunlight, so this area has its own darker, larger ones.

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2460C0] focus-visible:ring-offset-2';

const BUTTON = {
  primary: 'bg-[#2460C0] text-white hover:bg-[#1D4FAE]',
  plain: 'border border-[#B9C0D0] bg-white text-[#0D1B3E] hover:bg-[#EEF1F8]',
  danger: 'border border-[#C0293E] bg-white text-[#A8233A] hover:bg-[#FBEDEF]',
};

/** The same look for buttons and links. At least 44 px high, for thumbs. */
export const button = (look: keyof typeof BUTTON = 'plain', className?: string) =>
  clsx(
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 text-center text-base font-semibold',
    focusRing, BUTTON[look], className,
  );

export const linkStyle = clsx('font-semibold text-[#2460C0] underline-offset-2 hover:underline rounded', focusRing);
export const cardStyle = 'rounded-xl border border-[#D5DAE5] bg-white';
export const rowLink = clsx('block hover:bg-[#F5F7FB]', focusRing, 'focus-visible:ring-inset focus-visible:ring-offset-0');
export const mutedText = 'text-[#5B6480]';

export function Title({ children }: { children: ReactNode }) {
  return <h1 tabIndex={-1} className="text-2xl font-bold outline-none [overflow-wrap:anywhere]">{children}</h1>;
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} className={clsx(linkStyle, 'inline-flex min-h-11 max-w-full items-center gap-1.5 print:hidden')}>
      <ArrowLeft size={18} aria-hidden className="shrink-0" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </a>
  );
}

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={id} className="text-lg font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const NOTICE = {
  info: 'border-[#B9CDEE] bg-[#EEF4FD]',
  warn: 'border-[#E3C27A] bg-[#FDF6E4]',
  error: 'border-[#DDA0AA] bg-[#FBEDEF]',
};

export function Notice({ tone = 'info', children }: { tone?: keyof typeof NOTICE; children: ReactNode }) {
  return (
    <div role={tone === 'error' ? 'alert' : undefined} className={clsx('rounded-xl border px-4 py-3 [overflow-wrap:anywhere]', NOTICE[tone])}>
      {children}
    </div>
  );
}

export function SampleTag() {
  return (
    <span className="inline-block rounded-md border border-dashed border-[#8A5300] bg-[#FDF6E4] px-1.5 text-sm font-semibold text-[#7A4900]">
      Made-up sample
    </span>
  );
}

/** One large figure. `value` may be a sentence, such as "Client has paid Rs 500 extra". */
export function Figure({ label, value, hint, bad }: { label: string; value: string; hint?: string; bad?: boolean }) {
  return (
    <div className="p-[16px]">
      <dt className={mutedText}>{label}</dt>
      <dd className={clsx('text-[length:min(1.25rem,7vw)] font-bold leading-snug tabular-nums', bad && 'text-[#A8233A]')}>{value}</dd>
      {hint && <dd className={clsx('mt-0.5 text-sm', mutedText)}>{hint}</dd>}
    </div>
  );
}

export function Figures({ children }: { children: ReactNode }) {
  return <dl className={clsx(cardStyle, 'grid divide-y divide-[#D5DAE5] sm:grid-cols-3 sm:divide-x sm:divide-y-0')}>{children}</dl>;
}

/** A label with its amount on the right. */
export function Row({ label, value, strong }: { label: ReactNode; value: ReactNode; strong?: boolean }) {
  return (
    <div className={clsx('flex flex-wrap justify-between gap-x-4', strong && 'font-bold')}>
      <dt className="min-w-0 [overflow-wrap:anywhere]">{label}</dt>
      <dd className="ml-auto text-right tabular-nums">{value}</dd>
    </div>
  );
}

// ---- Form fields

interface FieldText {
  label: string;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
}

function useField({ label, error, hint, optional }: FieldText) {
  const id = useId();
  const noteId = `${id}-note`;
  return {
    control: {
      id,
      'aria-invalid': !!error || undefined,
      'aria-describedby': error || hint ? noteId : undefined,
      className: clsx(
        'block min-h-12 w-full rounded-xl border bg-white px-3 py-2 text-base text-[#0D1B3E] placeholder:text-[#5B6480]',
        focusRing, error ? 'border-[#C0293E]' : 'border-[#8B93A7]',
      ),
    },
    label: (
      <label htmlFor={id} className="mb-1 block font-semibold">
        {label}{optional && <span className={clsx('font-normal', mutedText)}> (optional)</span>}
      </label>
    ),
    note: (error || hint) && (
      <p id={noteId} className={clsx('mt-1 text-sm', error ? 'font-semibold text-[#A8233A]' : mutedText)}>{error || hint}</p>
    ),
  };
}

export function TextField({ label, error, hint, optional, ...input }: FieldText & InputHTMLAttributes<HTMLInputElement>) {
  const field = useField({ label, error, hint, optional });
  return (
    <div>
      {field.label}
      <input autoComplete="off" maxLength={200} {...input} {...field.control} />
      {field.note}
    </div>
  );
}

export function SelectField({ label, error, hint, optional, children, ...select }: FieldText & SelectHTMLAttributes<HTMLSelectElement>) {
  const field = useField({ label, error, hint, optional });
  return (
    <div>
      {field.label}
      <select {...select} {...field.control}>{children}</select>
      {field.note}
    </div>
  );
}

/** An amount box that reads back what was typed, so a missing zero is easy to see. */
export function AmountField({ value, hint, ...rest }: FieldText & { value: string } & InputHTMLAttributes<HTMLInputElement>) {
  const paise = parseRupees(value);
  return (
    <TextField
      {...rest}
      value={value}
      inputMode="decimal"
      maxLength={24}
      placeholder="0"
      hint={paise ? formatRs(paise) : hint ?? 'In rupees'}
    />
  );
}

/** Reads an amount box. Returns the paise, or the message to show. */
export function readAmount(value: string, allowZero = false): { paise: number } | { error: string } {
  if (!value.trim()) return { error: allowZero ? 'Enter the amount. It can be 0.' : 'Enter the amount.' };
  const paise = parseRupees(value);
  if (paise === null) return { error: 'Enter only a number, like 1500 or 1,50,000.50.' };
  if (paise === 0 && !allowZero) return { error: 'The amount must be more than zero.' };
  if (paise > MAX_PAISE) return { error: 'This is over Rs 100 crore. Check the number of zeros.' };
  return { paise };
}

/** After a failed submit, moves to the first field with a message. */
export function focusFirstError(form: HTMLFormElement) {
  requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid]')?.focus());
}

// ---- Confirmation

interface ConfirmProps {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  /** Return an error message to keep the dialog open. */
  onConfirm: () => string | void;
  onClose: () => void;
}

/** Mount it to open it. "Cancel" has the first focus. */
export function Confirm({ title, children, confirmLabel, onConfirm, onClose }: ConfirmProps) {
  const [error, setError] = useState('');
  return (
    <Modal isOpen onClose={onClose} title={title}>
      <div className="space-y-4">
        <div className="space-y-2 [overflow-wrap:anywhere]">{children}</div>
        {error && <Notice tone="error">{error}</Notice>}
        <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
          <button type="button" className={button('plain')} onClick={onClose}>Cancel</button>
          <button
            type="button"
            className={button('danger')}
            onClick={() => {
              const message = onConfirm();
              if (message) setError(message);
              else onClose();
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
