'use client';

import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useMedia } from '@/lib/useGet';
import { IconButton } from './Button';
import Modal from './Modal';

export interface DetailProps {
  title: string;
  onClose: () => void;
  menu?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  size?: 'md' | 'xl';
}

/**
 * The details of one thing in a list: a panel beside the list on wide screens,
 * a dialog on tablets and a sheet from the bottom on phones. Give [panel] only
 * where the page leaves room for it.
 */
export default function DetailSheet({ panel, ...props }: DetailProps & { panel?: boolean }) {
  const wide = useMedia('(min-width: 1280px)');
  if (panel && wide) return <Panel {...props} />;
  const { title, onClose, menu, footer, children, size } = props;
  return (
    <Modal isOpen title={title} onClose={onClose} menu={menu} footer={footer} size={size} fullTitle quietFocus guard={false}>
      {children}
    </Modal>
  );
}

function Panel({ title, onClose, menu, footer, children }: DetailProps) {
  const ref = useRef<HTMLElement>(null);
  const titleId = useId();

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    return () => {
      // Only when the focus was in the panel: clicking elsewhere keeps it there.
      if (opener && document.contains(opener) && (document.activeElement === document.body || document.activeElement === null)) {
        opener.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <aside
      ref={ref}
      tabIndex={-1}
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || e.defaultPrevented) return;
        e.preventDefault();
        onClose();
      }}
      className="card animate-panel-in sticky top-4 flex max-h-[calc(100dvh-32px)] w-[400px] shrink-0 flex-col outline-none print:hidden"
    >
      <div className="flex shrink-0 items-start gap-1 pb-2 pl-5 pr-3 pt-3">
        <h2 id={titleId} className="min-w-0 flex-1 pt-1.5 text-heading wrap-anywhere">{title}</h2>
        {menu}
        <IconButton label="Close" onClick={onClose}>
          <X size={18} aria-hidden />
        </IconButton>
      </div>
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-5">{children}</div>
      {footer && <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border-light px-5 py-3">{footer}</div>}
    </aside>
  );
}

/** A fact in a sheet: its name on the left, the value on the right or below when it is long. */
export const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 border-t border-border-light py-2 first:border-t-0">
    <dt className="text-text-secondary">{label}</dt>
    <dd className="max-w-full text-right wrap-anywhere">{children}</dd>
  </div>
);

export const Facts = ({ children }: { children: ReactNode }) => <dl>{children}</dl>;
