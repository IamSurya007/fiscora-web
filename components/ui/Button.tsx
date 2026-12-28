import clsx from 'clsx';
import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'text' | 'ghost' | 'danger' | 'danger-text';
type Size = 'sm' | 'md' | 'lg';

const variants: Record<Variant, string> = {
  primary: 'bg-navy text-white hover:bg-navy/90',
  secondary: 'border border-border-light bg-card text-navy hover:bg-input-fill',
  text: 'text-link hover:bg-active-nav',
  ghost: 'text-text-secondary hover:bg-active-nav hover:text-navy',
  /** Solid red is for the final confirmation only. */
  danger: 'bg-expense-red text-white hover:bg-expense-red/90',
  'danger-text': 'text-expense-red hover:bg-danger-bg',
};

/** Side padding in px: larger text must not also grow the space around it on a narrow phone. */
const sizes: Record<Size, string> = { sm: 'h-8 px-[12px]', md: 'h-9 px-[16px]', lg: 'h-11 px-[20px]' };

/** The button look, for links that act as buttons. */
export const buttonClass = (variant: Variant = 'primary', size: Size = 'md', className?: string) =>
  clsx(
    'tap inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full text-body font-medium whitespace-nowrap transition-colors duration-[120ms]',
    'disabled:cursor-not-allowed disabled:opacity-40',
    sizes[size],
    variants[variant],
    className,
  );

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  fullWidth?: boolean;
  children: ReactNode;
}

export default function Button({
  variant, size, loading = false, fullWidth, disabled, children, className, ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass(variant, size, clsx('relative', fullWidth && 'w-full', className))}
    >
      {loading && (
        // Sits in the side padding, so the button keeps its width.
        <Loader2 size={12} className="absolute left-1.5 top-1/2 -mt-1.5 animate-spin motion-reduce:animate-none" aria-hidden />
      )}
      {children}
    </button>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Read aloud; name the thing it acts on. */
  label: string;
  children: ReactNode;
}

export function IconButton({ label, children, className, type = 'button', ...props }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={clsx(
        'tap inline-flex size-[36px] shrink-0 items-center justify-center rounded-full text-text-secondary transition-colors duration-[120ms]',
        'hover:bg-navy/5 hover:text-navy disabled:opacity-40',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
