'use client';

import clsx from 'clsx';
import { ChevronDown, Search, X } from 'lucide-react';
import { useId, type ChangeEvent, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { caretAfterGrouping, groupAmount } from '@/lib/amount';

interface FieldProps {
  label: string;
  /** Read aloud only, where the layout already names the field. */
  hideLabel?: boolean;
  optional?: boolean;
  error?: string | null;
  hint?: ReactNode;
  /** Classes for the box around label and control. */
  className?: string;
}

type ControlProps = { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string };

/** Label, control, then the hint or the error, tied together for screen readers. */
export function Field({
  label, hideLabel, optional, error, hint, id, className, children,
}: FieldProps & { id?: string; children: (control: ControlProps) => ReactNode }) {
  const auto = useId();
  const controlId = id ?? auto;
  const note = error || hint;
  return (
    <div className={clsx('min-w-0', className)}>
      <label htmlFor={controlId} className={hideLabel ? 'sr-only' : 'mb-1.5 block text-meta font-medium text-text-secondary'}>
        {label}
        {optional && ' (optional)'}
      </label>
      {children({
        id: controlId,
        ...(error && { 'aria-invalid': true }),
        ...(note && { 'aria-describedby': `${controlId}-note` }),
      })}
      {note && (
        <p id={`${controlId}-note`} className={clsx('mt-1 text-caption', error ? 'text-expense-red' : 'text-text-secondary')}>
          {note}
        </p>
      )}
    </div>
  );
}

function split<P extends FieldProps & { id?: string }>(props: P) {
  const { label, hideLabel, optional, error, hint, id, className, ...control } = props;
  return { field: { label, hideLabel, optional, error, hint, id, className }, control };
}

export function Input(props: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const { field, control } = split(props);
  return <Field {...field}>{(a) => <input {...control} {...a} className="field" />}</Field>;
}

export function TextArea(props: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { field, control } = split(props);
  return <Field {...field}>{(a) => <textarea {...control} {...a} className="field" />}</Field>;
}

/**
 * Text rather than type="number", so "1,23,456.50" can be typed and pasted and
 * the scroll wheel changes nothing. Commas appear while typing. [large] is the
 * main amount of a form: big, with a line under it instead of a box.
 */
export function AmountInput({
  large, onValue, ...props
}: FieldProps & Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> & { large?: boolean; onValue: (text: string) => void }) {
  const { field, control } = split(props);
  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const text = groupAmount(input.value);
    if (text !== input.value) {
      const at = caretAfterGrouping(input.value, input.selectionStart ?? input.value.length, text);
      // Written here so that React finds the value it is about to set and leaves the cursor alone.
      input.value = text;
      input.setSelectionRange(at, at);
    }
    onValue(text);
  };
  return (
    <Field {...field}>
      {(a) => (
        <span className="relative block">
          <span aria-hidden className={clsx('pointer-events-none absolute top-1/2 -translate-y-1/2', large ? 'left-0 text-hero' : 'left-3 text-text-secondary')}>
            ₹
          </span>
          <input
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
            {...control}
            {...a}
            onChange={onChange}
            className={clsx('tnum', large ? 'field-large' : 'field pl-7!')}
          />
        </span>
      )}
    </Field>
  );
}

export interface Option {
  value: string;
  label: string;
}

export function Select({
  options, placeholder, ...props
}: FieldProps & SelectHTMLAttributes<HTMLSelectElement> & { options: readonly Option[]; placeholder?: string }) {
  const { field, control } = split(props);
  return (
    <Field {...field}>
      {(a) => (
        <span className="relative block">
          <select {...control} {...a} className="field appearance-none truncate pr-9!">
            {placeholder && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <ChevronDown size={16} aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary" />
        </span>
      )}
    </Field>
  );
}

/** A slim pill-shaped select for filters on the page background. */
export function FilterSelect({
  label, options, value, onChange, id,
}: {
  label: string;
  /** The first option is the "all" choice and has the value "". */
  options: readonly Option[];
  value: string;
  onChange: (value: string) => void;
  id?: string;
}) {
  const current = options.find((o) => o.value === value);
  return (
    <span
      className={clsx(
        'tap relative inline-flex h-8 max-w-full min-w-0 items-center rounded-full pl-3 pr-2 text-meta font-medium',
        'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-link',
        value ? 'bg-navy text-white' : 'bg-card',
      )}
    >
      <span aria-hidden className="truncate">
        {value && current ? current.label.trim() : label}
      </span>
      <ChevronDown size={14} aria-hidden className="ml-1 shrink-0" />
      <select
        id={id}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 z-1 w-full cursor-pointer text-navy opacity-0 pointer-coarse:-top-1.5 pointer-coarse:h-11 pointer-coarse:text-[16px]"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </span>
  );
}

export function SearchField({
  label, value, onChange, placeholder, id, className, onCard,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  id?: string;
  className?: string;
  onCard?: boolean;
}) {
  return (
    <div className={clsx('relative min-w-0', className)}>
      <Search size={16} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary" />
      <input
        id={id}
        type="search"
        enterKeyHint="search"
        aria-label={label}
        placeholder={placeholder ?? label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={clsx(
          'h-9 w-full truncate rounded-full pl-10 pr-10 text-body outline-offset-0 focus:outline-2 focus:outline-link',
          'pointer-coarse:h-11 pointer-coarse:text-[16px] [&::-webkit-search-cancel-button]:hidden',
          onCard ? 'bg-input-fill' : 'bg-card',
        )}
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange('')}
          className="tap absolute right-1 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-text-secondary hover:text-navy"
        >
          <X size={14} aria-hidden />
        </button>
      )}
    </div>
  );
}

export function Switch({
  label, hint, checked, onChange, disabled, id,
}: {
  label: string;
  hint?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
}) {
  const auto = useId();
  const controlId = id ?? auto;
  return (
    <div className="flex min-h-11 items-center gap-4">
      <label htmlFor={controlId} className="min-w-0 flex-1 cursor-pointer">
        <span className="block text-body font-medium">{label}</span>
        {hint && (
          <span id={`${controlId}-note`} className="block text-caption text-text-secondary">
            {hint}
          </span>
        )}
      </label>
      <button
        id={controlId}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        aria-describedby={hint ? `${controlId}-note` : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={clsx(
          'tap relative h-6 w-10 shrink-0 rounded-full transition-colors duration-[120ms] disabled:opacity-40',
          checked ? 'bg-navy' : 'bg-muted',
        )}
      >
        <span className={clsx('absolute left-0.5 top-0.5 size-5 rounded-full bg-card transition-transform duration-[120ms]', checked && 'translate-x-4')} />
      </button>
    </div>
  );
}
