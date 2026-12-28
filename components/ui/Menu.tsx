'use client';

import clsx from 'clsx';
import { MoreHorizontal, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { IconButton } from './Button';

export interface MenuItem {
  label: string;
  icon?: LucideIcon;
  onSelect?: () => void;
  href?: string;
  danger?: boolean;
  disabled?: boolean;
}

/** A button that opens a list of actions. Without a trigger it is the "⋯" of a row. */
export default function Menu({
  label, items, trigger, header, up,
}: {
  /** e.g. "Actions for BigBasket" */
  label: string;
  items: (MenuItem | false | null | undefined)[];
  trigger?: { content: ReactNode; className: string };
  header?: ReactNode;
  up?: boolean;
}) {
  const [place, setPlace] = useState<{ top?: number; bottom?: number; left?: number; right?: number } | null>(null);
  const anchor = useRef<HTMLSpanElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const shown = items.filter((i): i is MenuItem => !!i);
  const open = place !== null;

  const close = useCallback((refocus = true) => {
    setPlace(null);
    if (refocus) anchor.current?.querySelector('button')?.focus();
  }, []);

  const toggle = () => {
    if (open) return close();
    const box = anchor.current!.getBoundingClientRect();
    const height = shown.length * 40 + 24;
    const above = up || (box.bottom + height > window.innerHeight - 72 && box.top > height);
    const width = document.documentElement.clientWidth;
    setPlace({
      ...(above ? { bottom: window.innerHeight - box.top + 4 } : { top: box.bottom + 4 }),
      ...(box.left < width / 2 ? { left: Math.max(8, box.left) } : { right: Math.max(8, width - box.right) }),
    });
  };

  useEffect(() => {
    if (!open) return;
    list.current?.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled])')?.focus({ preventScroll: true });
    const away = (e: Event) => {
      if (!list.current?.contains(e.target as Node) && !anchor.current?.contains(e.target as Node)) close(false);
    };
    const move = () => close(false);
    document.addEventListener('pointerdown', away);
    window.addEventListener('resize', move);
    window.addEventListener('scroll', move, true);
    return () => {
      document.removeEventListener('pointerdown', away);
      window.removeEventListener('resize', move);
      window.removeEventListener('scroll', move, true);
    };
  }, [open, close]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' || e.key === 'Tab') {
      if (e.key === 'Escape') e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }
    const all = [...list.current!.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled])')];
    const i = all.indexOf(document.activeElement as HTMLElement);
    const next = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    all[(next + all.length) % all.length]?.focus();
  };

  const props = { onClick: toggle, 'aria-haspopup': 'menu' as const, 'aria-expanded': open, 'aria-label': label };

  return (
    <>
      {trigger ? (
        <span ref={anchor} className="block">
          <button type="button" {...props} className={trigger.className}>
            {trigger.content}
          </button>
        </span>
      ) : (
        <span ref={anchor} className="inline-flex">
          <IconButton label={label} {...props}>
            <MoreHorizontal size={18} aria-hidden />
          </IconButton>
        </span>
      )}
      {open &&
        createPortal(
          <div
            ref={list}
            data-layer
            style={place}
            onKeyDown={onKeyDown}
            className="surface animate-fade-in fixed z-70 min-w-44 max-w-[calc(100vw-16px)] rounded-field bg-card p-1 shadow-float"
          >
            {header}
            <div role="menu" aria-label={label}>
              {shown.map((item, i) => {
                const look = clsx(
                  'flex h-10 w-full items-center gap-2.5 rounded-lg px-3 text-left text-body whitespace-nowrap pointer-coarse:h-11',
                  'hover:bg-input-fill focus-visible:bg-input-fill focus-visible:-outline-offset-2',
                  item.danger ? 'text-expense-red' : 'text-navy',
                  item.disabled && 'opacity-40',
                );
                const inner = (
                  <>
                    {item.icon && <item.icon size={16} aria-hidden className={item.danger ? undefined : 'text-text-secondary'} />}
                    {item.label}
                  </>
                );
                return item.href ? (
                  <Link key={i} role="menuitem" tabIndex={-1} href={item.href} onClick={() => close(false)} className={look}>
                    {inner}
                  </Link>
                ) : (
                  <button
                    key={i}
                    type="button"
                    role="menuitem"
                    tabIndex={-1}
                    aria-disabled={item.disabled || undefined}
                    onClick={() => {
                      if (item.disabled) return;
                      close();
                      item.onSelect?.();
                    }}
                    className={look}
                  >
                    {inner}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
