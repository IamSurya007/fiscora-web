import clsx from 'clsx';
import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

interface SectionCardProps {
  title: string;
  icon?: LucideIcon;
  /** A link or small button on the right of the title. */
  action?: ReactNode;
  children: ReactNode;
  id?: string;
  className?: string;
}

/** A white card with a quiet title. Children bring their own padding, or are rows. */
export function SectionCard({ title, icon: Icon, action, children, id, className }: SectionCardProps) {
  return (
    <section id={id} aria-label={title} className={clsx('card', className)}>
      <div className="flex min-h-11 items-center gap-2 px-4 pt-1 text-text-secondary">
        {Icon && <Icon size={16} aria-hidden className="shrink-0" />}
        <h2 className="min-w-0 flex-1 truncate text-meta font-medium">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export const CardLink = ({ href, children, label }: { href: string; children: ReactNode; label?: string }) => (
  <Link href={href} aria-label={label} className="tap shrink-0 rounded-full text-meta font-medium text-link hover:underline">
    {children}
  </Link>
);

/** A small labelled value under a main number. */
export const Stat = ({ label, children, className }: { label: string; children: ReactNode; className?: string }) => (
  <div className={clsx('min-w-0', className)}>
    <dt className="text-caption text-text-secondary">{label}</dt>
    <dd className="mt-0.5 text-stat">{children}</dd>
  </div>
);

export const Stats = ({ children, className }: { children: ReactNode; className?: string }) => (
  <dl className={clsx('flex flex-wrap gap-x-8 gap-y-3', className)}>{children}</dl>
);

/** One thing in a list: what it is on the left, how much on the right. */
export function Row({
  icon, title, caption, value, valueCaption, href, onClick, label, menu, tone, pill,
}: {
  icon?: ReactNode;
  title: ReactNode;
  caption?: ReactNode;
  value?: ReactNode;
  valueCaption?: ReactNode;
  href?: string;
  onClick?: () => void;
  /** The row as one sentence, for screen readers. */
  label?: string;
  menu?: ReactNode;
  tone?: 'danger';
  pill?: ReactNode;
}) {
  const content = (
    <>
      {icon}
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate font-medium">{title}</span>
          {pill}
        </span>
        {caption && (
          <span className={clsx('block truncate text-caption', tone === 'danger' ? 'text-expense-red' : 'text-text-secondary')}>{caption}</span>
        )}
      </span>
      {value !== undefined && (
        <span className="shrink-0 text-right">
          <span className="block font-medium">{value}</span>
          {valueCaption && <span className="block text-caption text-text-secondary">{valueCaption}</span>}
        </span>
      )}
    </>
  );
  const shape = clsx(
    'flex min-w-0 flex-1 items-center gap-3 py-2 pl-4 text-left',
    menu ? 'pr-1' : 'pr-4',
    caption ? 'min-h-14' : icon ? 'min-h-13' : 'min-h-11',
  );
  const target = 'transition-colors duration-[120ms] group-last/row:rounded-b-card hover:bg-row-hover focus-visible:-outline-offset-2';
  return (
    <li className="group/row flex items-center">
      {href ? (
        <Link href={href} aria-label={label} className={clsx(shape, target)}>
          {content}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} aria-label={label} className={clsx(shape, target)}>
          {content}
        </button>
      ) : (
        <div className={shape}>{content}</div>
      )}
      {menu && <span className="shrink-0 pr-2">{menu}</span>}
    </li>
  );
}

export const Rows = ({
  children, plain, className, id, label,
}: {
  children: ReactNode;
  /** For rows with no icon square: hairlines start at the card padding. */
  plain?: boolean;
  className?: string;
  id?: string;
  label?: string;
}) => (
  <ul id={id} aria-label={label} className={clsx('rows', plain && '[--row-inset:16px]', className)}>
    {children}
  </ul>
);

/** The 36px square at the start of a row. */
export const RowIcon = ({ children, className }: { children: ReactNode; className?: string }) => (
  <span aria-hidden className={clsx('grid size-9 shrink-0 place-items-center rounded-[10px] bg-input-fill text-meta font-semibold text-text-secondary', className)}>
    {children}
  </span>
);

const pills = {
  danger: 'bg-danger-bg text-expense-red',
  warning: 'bg-warning-bg text-warning-text',
  success: 'bg-success-bg text-income-green',
  plain: 'bg-input-fill text-text-secondary',
};

/** Only for states that need attention or close a matter: Overdue, Near limit, Over, Paid, Unpaid. */
export const StatusPill = ({ tone, children }: { tone: keyof typeof pills; children: ReactNode }) => (
  <span className={clsx('inline-flex h-5 shrink-0 items-center rounded-[10px] px-2 text-caption font-medium', pills[tone])}>{children}</span>
);
