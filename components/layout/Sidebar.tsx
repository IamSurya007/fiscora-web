'use client';

import clsx from 'clsx';
import { LogOut } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Menu from '@/components/ui/Menu';
import { Avatar, useAccount } from './account';
import Logo from './Logo';
import { isCurrent, navGroups, settingsItem, type NavItem } from './nav';

function Item({ href, label, icon: Icon }: NavItem) {
  const current = isCurrent(usePathname(), href);
  return (
    <li>
      <Link
        href={href}
        aria-current={current ? 'page' : undefined}
        className={clsx(
          'flex h-9 items-center gap-2.5 rounded-full px-3 font-medium transition-colors duration-[120ms]',
          current ? 'bg-card text-navy' : 'text-text-secondary hover:bg-navy/4 hover:text-navy',
        )}
      >
        <Icon size={18} aria-hidden className="shrink-0" />
        {label}
      </Link>
    </li>
  );
}

export default function Sidebar() {
  const { name, email, photo, signOut } = useAccount();
  return (
    <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col px-3 py-4 lg:flex print:hidden">
      <Link href="/" aria-label="Fiscora home page" className="self-start rounded-full px-3 pb-3 pt-1">
        <Logo />
      </Link>
      <nav aria-label="Main" className="thin-scroll -mx-1 flex min-h-0 flex-1 flex-col overflow-y-auto px-1 py-1">
        {navGroups.map((group) => (
          <div key={group.label ?? 'top'}>
            {group.label && <p className="mx-3 mb-1 mt-4 text-caption font-medium text-text-secondary">{group.label}</p>}
            <ul aria-label={group.label}>
              {group.items.map((item) => (
                <Item key={item.href} {...item} />
              ))}
            </ul>
          </div>
        ))}
        <ul className="mt-auto pt-4">
          <Item {...settingsItem} />
        </ul>
      </nav>
      <Menu
        up
        label={`Account: ${name}`}
        items={[{ label: 'Sign out', icon: LogOut, onSelect: signOut }]}
        header={
          <div className="max-w-56 px-3 pb-2 pt-2">
            <p className="truncate font-medium">{name}</p>
            <p className="truncate text-caption text-text-secondary">{email}</p>
          </div>
        }
        trigger={{
          className: 'mt-1 flex h-11 w-full items-center gap-2.5 rounded-full px-2 text-left font-medium hover:bg-navy/4',
          content: (
            <>
              <Avatar name={name} photo={photo} />
              <span className="truncate">{name}</span>
            </>
          ),
        }}
      />
    </aside>
  );
}
