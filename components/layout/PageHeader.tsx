'use client';

import clsx from 'clsx';
import { ArrowLeft, Eye, EyeOff, Plus, Sparkles, WifiOff } from 'lucide-react';
import Link from 'next/link';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import Button, { IconButton } from '@/components/ui/Button';
import { useHideAmounts } from '@/context/HideAmountsContext';
import { useOnline } from '@/lib/useGet';
import { useAiPanel } from './AiPanelContext';

/** The one header line of a page: title, Hide amounts, Fiscora AI, main action. */
export default function PageHeader({
  title, back, action, className,
}: {
  title: string;
  back?: { href: string; label: string };
  action?: ReactNode;
  className?: string;
}) {
  const { hidden, toggle } = useHideAmounts();
  const ai = useAiPanel();
  const online = useOnline();
  return (
    <>
      <header className={clsx('mb-3 flex min-h-11 flex-wrap items-center justify-end gap-2 md:mb-4 print:mb-4', className)}>
        {back && (
          <Link
            href={back.href}
            aria-label={back.label}
            title={back.label}
            className="tap -ml-2 inline-flex size-9 shrink-0 items-center justify-center rounded-full text-text-secondary hover:bg-navy/5 hover:text-navy print:hidden"
          >
            <ArrowLeft size={18} aria-hidden />
          </Link>
        )}
        <h1 className="min-w-0 flex-1 truncate text-title">{title}</h1>
        <div className="flex shrink-0 items-center gap-2 print:hidden">
          <IconButton label="Hide amounts" aria-pressed={hidden} onClick={toggle} id="hide-amounts-btn">
            {hidden ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
          </IconButton>
          <IconButton label="Ask Fiscora AI" aria-expanded={ai.open} onClick={ai.show} id="ask-ai-btn">
            <Sparkles size={18} aria-hidden />
          </IconButton>
          {action}
        </div>
      </header>
      <div role="status" className="print:hidden">
        {!online && (
          <p className="mb-3 flex items-center gap-2 rounded-field bg-warning-bg px-3 py-2 text-meta text-warning-text md:mb-4">
            <WifiOff size={16} aria-hidden className="shrink-0" />
            You&apos;re offline. Showing what was loaded earlier.
          </p>
        )}
      </div>
    </>
  );
}

/** "Add" with a plus; only the plus shows on very narrow screens. */
export function AddButton({ children = 'Add', label, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { children?: ReactNode; label: string }) {
  return (
    <Button type="button" {...props} aria-label={label} className="max-[359px]:w-9 max-[359px]:px-0">
      <Plus size={16} aria-hidden />
      <span className="max-[359px]:hidden">{children}</span>
    </Button>
  );
}
