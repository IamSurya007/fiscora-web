'use client';

import clsx from 'clsx';
import { Globe, Home, Landmark, LogOut, MoreHorizontal, Receipt, TrendingUp, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import Modal from '@/components/ui/Modal';
import { Avatar, useAccount } from './account';
import { isCurrent, navGroups, settingsItem } from './nav';

const tabs: { href: string; label: string; icon: LucideIcon }[] = [
  { href: '/dashboard', label: 'Home', icon: Home },
  { href: '/expenses', label: 'Transactions', icon: Receipt },
  { href: '/loans', label: 'Loans', icon: Landmark },
  { href: '/investments', label: 'Invest', icon: TrendingUp },
];

/** The landing page. On desktop the logo in the sidebar leads there. */
const websiteItem = { href: '/', label: 'Fiscora website', icon: Globe };

const look = (on: boolean) =>
  clsx(
    'relative z-1 flex h-full flex-auto flex-col items-center justify-center gap-px rounded-full px-1 text-[10px] leading-[13px] transition-colors duration-[280ms]',
    on ? 'font-semibold text-navy' : 'font-medium text-text-secondary',
  );

/** The floating bar below 1024px, the same as the one in the mobile app. */
export default function BottomBar() {
  const pathname = usePathname();
  const [more, setMore] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  const [mark, setMark] = useState<{ left: number; width: number } | null>(null);
  const index = tabs.findIndex((t) => isCurrent(pathname, t.href));
  const selected = index < 0 ? tabs.length : index;

  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const measure = () => {
      const tab = el.querySelectorAll<HTMLElement>('[data-tab]')[selected];
      if (tab?.offsetWidth) setMark({ left: tab.offsetLeft, width: tab.offsetWidth });
    };
    // Also runs once at the start, and when the font arrives and labels resize.
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    el.querySelectorAll('[data-tab]').forEach((t) => observer.observe(t));
    return () => observer.disconnect();
  }, [selected]);

  return (
    <>
      <nav
        aria-label="Main"
        className="pointer-events-none fixed inset-x-3 bottom-[calc(12px+env(safe-area-inset-bottom))] z-30 lg:hidden print:hidden"
      >
        <div ref={bar} className="surface pointer-events-auto relative mx-auto flex h-13.5 max-w-[440px] rounded-full bg-card p-1 shadow-float">
          {mark && (
            <span
              aria-hidden
              data-highlight
              style={{ width: mark.width, transform: `translateX(${mark.left}px)` }}
              className="absolute left-0 top-1 h-11.5 rounded-full bg-active-nav transition-[transform,width] duration-[280ms] ease-app"
            />
          )}
          {tabs.map(({ href, label, icon: Icon }, i) => (
            <Link key={href} href={href} data-tab aria-current={i === selected ? 'page' : undefined} className={look(i === selected)}>
              <Icon size={20} aria-hidden />
              {label}
            </Link>
          ))}
          <button
            type="button"
            data-tab
            data-selected={selected === tabs.length || undefined}
            aria-haspopup="dialog"
            aria-expanded={more}
            onClick={() => setMore(true)}
            className={look(selected === tabs.length)}
          >
            <MoreHorizontal size={20} aria-hidden />
            More
          </button>
        </div>
      </nav>
      <MoreSheet open={more} onClose={() => setMore(false)} pathname={pathname} />
    </>
  );
}

function MoreSheet({ open, onClose, pathname }: { open: boolean; onClose: () => void; pathname: string }) {
  const { name, email, photo, signOut } = useAccount();
  return (
    <Modal isOpen={open} onClose={onClose} title="More">
      <div className="mb-2 flex items-center gap-3">
        <Avatar name={name} photo={photo} size={36} />
        <div className="min-w-0">
          <p className="truncate font-medium">{name}</p>
          <p className="truncate text-caption text-text-secondary">{email}</p>
        </div>
      </div>
      <nav aria-label="All pages">
        {[...navGroups, { label: 'You', items: [settingsItem, websiteItem] }].map((group) => (
          <div key={group.label ?? 'top'}>
            {group.label && <p className="mb-1 mt-3 px-3 text-caption font-medium text-text-secondary">{group.label}</p>}
            <ul className="grid grid-cols-2 gap-x-2">
              {group.items.map(({ href, label, icon: Icon }) => {
                const current = isCurrent(pathname, href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      onClick={onClose}
                      aria-current={current ? 'page' : undefined}
                      className={clsx('flex h-11 items-center gap-2.5 rounded-full px-3 font-medium', current ? 'bg-active-nav' : 'hover:bg-input-fill')}
                    >
                      <Icon size={18} aria-hidden className="shrink-0 text-text-secondary" />
                      <span className="truncate">{label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <button
        type="button"
        onClick={() => {
          onClose();
          signOut();
        }}
        className="mt-1 flex h-11 w-full items-center gap-2.5 rounded-full px-3 text-left font-medium hover:bg-input-fill"
      >
        <LogOut size={18} aria-hidden className="shrink-0 text-text-secondary" />
        Sign out
      </button>
    </Modal>
  );
}
