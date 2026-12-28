'use client';

import clsx from 'clsx';
import { Inbox, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { apiMessage } from '@/lib/api';
import { dayAndTime } from '@/lib/dates';
import type { Query } from '@/lib/useGet';
import Button from './Button';

export const Skeleton = ({ className }: { className?: string }) => <span aria-hidden className={clsx('skeleton block', className)} />;

export function RowsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex h-14 items-center gap-3 px-4">
          <Skeleton className="size-9 shrink-0 rounded-[10px]!" />
          <span className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-1/4" />
          </span>
          <Skeleton className="h-3.5 w-16" />
        </div>
      ))}
    </div>
  );
}

/** A main number with small stats under it. */
export function StatsSkeleton({ hero = true, stats = 2 }: { hero?: boolean; stats?: number }) {
  return (
    <div role="status" aria-label="Loading" className="p-4 pt-1">
      {hero && <Skeleton className="my-[3px] h-8 w-48 max-w-full" />}
      {stats > 0 && (
        <div className={clsx('flex gap-8', hero && 'mt-4')}>
          {Array.from({ length: stats }, (_, i) => (
            <span key={i} className="space-y-1.5">
              <Skeleton className="h-3 w-14" />
              <Skeleton className="h-4 w-20" />
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, children, action }: { icon?: LucideIcon; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-8 text-center">
      <Icon size={24} aria-hidden className="text-text-secondary" />
      <p className="max-w-xs text-text-secondary">{children}</p>
      {action}
    </div>
  );
}

/** Says what could not be loaded, right where it would have been. */
export function ErrorState({ what, error, onRetry }: { what: string; error?: unknown; onRetry: () => void }) {
  const tooMany = (error as { response?: { status?: number } } | undefined)?.response?.status === 429;
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-6 py-8 text-center">
      <p className="text-text-secondary">{tooMany ? apiMessage(error, '') : `Couldn't load ${what}.`}</p>
      <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

/** For a small part of a card that is otherwise complete. */
export const PartFailed = ({ what, onRetry, className }: { what: string; onRetry: () => void; className?: string }) => (
  <p role="alert" className={clsx('text-caption text-text-secondary', className)}>
    Couldn&apos;t load {what}.{' '}
    <button type="button" onClick={onRetry} className="tap font-medium text-link hover:underline">
      Try again
    </button>
  </p>
);

/** Shows a query's content, or its loading, failed or out-of-date state in its place. */
export function Async<T>({
  query, what, skeleton, children,
}: {
  query: Query<T>;
  /** Finishes "Couldn't load ...", e.g. "your loans". */
  what: string;
  skeleton?: ReactNode;
  children: (data: T) => ReactNode;
}) {
  if (query.error !== undefined) return <ErrorState what={what} error={query.error} onRetry={query.reload} />;
  if (query.data === undefined) return skeleton ?? <RowsSkeleton />;
  return (
    <div aria-busy={query.refreshing || undefined} className={clsx('transition-opacity duration-200', query.refreshing && 'opacity-60')}>
      {children(query.data)}
      {query.staleSince !== undefined && (
        <p role="status" className="flex items-center gap-2 px-4 pb-3 text-caption text-text-secondary">
          Updated {dayAndTime(query.staleSince)}
          <button type="button" onClick={query.reload} className="tap font-medium text-link hover:underline">
            Try again
          </button>
        </p>
      )}
    </div>
  );
}
