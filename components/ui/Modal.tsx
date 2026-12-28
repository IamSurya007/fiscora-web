'use client';

import clsx from 'clsx';
import { X } from 'lucide-react';
import { createContext, useContext, useEffect, useId, useRef, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Button, { IconButton } from './Button';
import { confirmAction } from './confirm';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** md is 480 wide; xl is 640, for the invoice and loan details. */
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** Stays in view under the content. With onSubmit, a submit button here submits the form. */
  footer?: ReactNode;
  onSubmit?: () => void;
  /** Why the last save failed; shown above the footer. */
  error?: string | null;
  /** Unsaved changes the typed fields do not show, such as a chosen category. */
  dirty?: boolean;
  /** Set false for dialogs with a field but nothing worth keeping. */
  guard?: boolean;
  /** Focus the title rather than the first field. */
  quietFocus?: boolean;
  /** A save is on its way: the dialog stays until it is done. */
  busy?: boolean;
  /** The title is a name someone typed: show all of it instead of one line. */
  fullTitle?: boolean;
  /** Goes next to Close. */
  menu?: ReactNode;
}

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

const focusables = (root: HTMLElement) =>
  Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0);

/** Open dialogs, the top one last. Only the top one answers the keyboard. */
const stack: symbol[] = [];
let bodyOverflow = '';

/**
 * Keeps focus inside [panel] while open, closes on Escape, stops the page
 * behind from scrolling and gives focus back to whatever opened it.
 */
export function useLayer(open: boolean, onEscape: () => void, options: { quietFocus?: boolean } = {}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const escape = useRef(onEscape);
  const { quietFocus } = options;
  useEffect(() => {
    escape.current = onEscape;
  });

  useEffect(() => {
    const panel = panelRef.current;
    if (!open || !panel) return;
    const id = Symbol();
    const opener = document.activeElement as HTMLElement | null;
    if (stack.length === 0) {
      bodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    stack.push(id);

    const body = panel.querySelector<HTMLElement>('[data-body]');
    const first = quietFocus ? undefined : panel.querySelector<HTMLElement>('[data-autofocus]') ?? (body ? focusables(body)[0] : undefined);
    (first ?? panel).focus({ preventScroll: true });

    const onKeyDown = (e: KeyboardEvent) => {
      if (stack.at(-1) !== id) return;
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault();
        escape.current();
        return;
      }
      if (e.key !== 'Tab') return;
      // Undo in a message stays reachable: it comes after the last control.
      const undo = [...document.querySelectorAll<HTMLElement>('[data-toast-action]')];
      const items = [...focusables(panel), ...undo];
      const active = document.activeElement as HTMLElement | null;
      const edge = e.shiftKey ? items[0] : items.at(-1);
      const hop = items.indexOf(active!) + (e.shiftKey ? -1 : 1);
      if (items.length === 0) {
        e.preventDefault();
        panel.focus();
      } else if (active !== edge && (undo.includes(active!) || undo.includes(items[hop]))) {
        e.preventDefault();
        items[hop]?.focus();
      } else if (active === edge || (!panel.contains(active) && !undo.includes(active!)) || (e.shiftKey && active === panel)) {
        e.preventDefault();
        (e.shiftKey ? items.at(-1) : items[0])?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      stack.splice(stack.indexOf(id), 1);
      if (stack.length === 0) document.body.style.overflow = bodyOverflow;
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
    };
  }, [open, quietFocus]);

  return panelRef;
}

const CloseContext = createContext<() => void>(() => {});

/** Closes the dialog the way its X does: unsaved changes are asked about first. */
export const useModalClose = () => useContext(CloseContext);

export function CancelButton({ children = 'Cancel', disabled }: { children?: ReactNode; disabled?: boolean }) {
  return (
    <Button type="button" variant="secondary" disabled={disabled} onClick={useModalClose()}>
      {children}
    </Button>
  );
}

const widths = { sm: 'md:max-w-[400px]', md: 'md:max-w-[480px]', lg: 'md:max-w-[520px]', xl: 'md:max-w-[640px]' };

/** A centred dialog from 768px, a sheet from the bottom below that. */
export default function Modal(props: ModalProps) {
  return props.isOpen ? <OpenModal {...props} /> : null;
}

function OpenModal({
  onClose, title, children, size = 'md', footer, onSubmit, error, dirty, guard = true, quietFocus, busy, menu, fullTitle,
}: ModalProps) {
  const titleId = useId();
  const typed = useRef(false);
  const asking = useRef(false);

  const requestClose = async () => {
    if (busy) return;
    if (!guard || (!typed.current && !dirty)) return onClose();
    if (asking.current) return;
    asking.current = true;
    const discard = await confirmAction({
      title: 'Discard changes?',
      body: 'What you entered here has not been saved.',
      confirmLabel: 'Discard',
      cancelLabel: 'Keep editing',
      danger: true,
    });
    asking.current = false;
    if (discard) onClose();
  };

  const panelRef = useLayer(true, () => void requestClose(), { quietFocus });
  const content = (
    <>
      <div data-body className="thin-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 pt-1 md:px-6">
        {children}
      </div>
      {(footer || error) && (
        <div className="shrink-0 border-t border-border-light px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 md:px-6 md:pb-4">
          {error && (
            <p role="alert" className="mb-3 text-meta text-expense-red">
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-end gap-2">{footer}</div>
        </div>
      )}
    </>
  );

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6 print:hidden">
      <div aria-hidden className="animate-fade-in absolute inset-0 bg-navy/40" onClick={() => void requestClose()} />
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onInput={(e) => {
          // Typing in a dialog opened from this one is not a change here.
          e.stopPropagation();
          typed.current = true;
        }}
        className={clsx(
          'surface relative flex max-h-[90dvh] w-full flex-col rounded-t-sheet bg-card shadow-modal outline-none max-md:animate-sheet-in md:animate-pop-in md:rounded-sheet',
          widths[size],
        )}
      >
        <span aria-hidden className="mx-auto mt-2 h-1 w-8 shrink-0 rounded-full bg-border-light md:hidden" />
        <div className="flex shrink-0 items-center gap-2 py-2 pl-4 pr-2 md:pl-6 md:pr-4 md:pt-4">
          <h2 id={titleId} className={clsx('min-w-0 flex-1 text-heading', fullTitle ? 'line-clamp-4 wrap-anywhere' : 'truncate')}>
            {title}
          </h2>
          {menu}
          <IconButton label="Close" disabled={busy} onClick={() => void requestClose()}>
            <X size={18} aria-hidden />
          </IconButton>
        </div>
        <CloseContext.Provider value={() => void requestClose()}>
          {onSubmit ? (
            <form
              noValidate
              className="flex min-h-0 flex-1 flex-col"
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                e.stopPropagation();
                onSubmit();
              }}
            >
              {content}
            </form>
          ) : (
            content
          )}
        </CloseContext.Provider>
      </div>
    </div>,
    document.body,
  );
}
