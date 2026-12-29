'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import api, { apiMessage } from '@/lib/api';
import { istMonth } from '@/lib/dates';
import { notify } from '@/lib/notify';
import { shiftMonth } from '@/lib/review';
import { useGet, type Query } from '@/lib/useGet';
import type { Account, Expense } from '@/types';

export interface Filters {
  /** Category or subcategory id. */
  category: string;
  source: string;
  month: string;
  /** A search spans all months. */
  q: string;
  needsReview: boolean;
}

export const PAGE_SIZE = 50;
export const listOf = <T,>(data: T[] | { data?: T[] } | undefined): T[] => (Array.isArray(data) ? data : (data?.data ?? []));

export function listParams(f: Filters): Record<string, string | number> {
  const q = f.q.trim();
  return {
    limit: PAGE_SIZE,
    ...(q ? { q } : { month: f.month }),
    ...(f.category && { categoryId: f.category }),
    ...(f.source && { source: f.source }),
    ...(f.needsReview && { needsReview: 'true' }),
  };
}

/** The first page for the filters, then more by the id of the last row shown. */
export function useTransactions(filters: Filters) {
  const params = listParams(filters);
  const key = JSON.stringify(params);
  const first = useGet<Expense[] | { data: Expense[] }>('/expenses', params);
  const [more, setMore] = useState<{ key: string; base: unknown; rows: Expense[]; full: boolean }>();
  const [changed, setChanged] = useState<{ base: unknown; byId: Record<string, Expense | null> }>();
  const [loadingMore, setLoadingMore] = useState(false);
  const latest = useRef('');
  const { data } = first;

  useEffect(() => {
    latest.current = key;
  });

  // Rows added or changed here belong to the page they were made on; a reload drops them.
  const extra = more && more.key === key && more.base === data ? more : undefined;
  const edits = changed && changed.base === data ? changed.byId : undefined;

  const { rows, lastId } = useMemo(() => {
    const seen = new Set<string>();
    const all = [...listOf(data), ...(extra?.rows ?? [])].filter((t) => !seen.has(t.id) && seen.add(t.id));
    return {
      rows: all.flatMap((t) => {
        const now = edits && t.id in edits ? edits[t.id] : t;
        return now ? [now] : [];
      }),
      lastId: all.at(-1)?.id,
    };
  }, [data, extra, edits]);

  const hasMore = extra ? extra.full : listOf(data).length === PAGE_SIZE;

  const loadMore = async () => {
    if (loadingMore || !lastId) return;
    setLoadingMore(true);
    try {
      const res = await api.get<Expense[] | { data: Expense[] }>('/expenses', { params: { ...params, cursor: lastId } });
      const page = listOf(res.data);
      if (latest.current === key) {
        setMore((m) => ({
          key,
          base: data,
          rows: [...(m && m.key === key && m.base === data ? m.rows : []), ...page],
          full: page.length === PAGE_SIZE,
        }));
      }
    } catch (err) {
      notify.error(apiMessage(err, "Couldn't load more transactions."));
    } finally {
      setLoadingMore(false);
    }
  };

  /** Shows a saved change at once; null takes the row away. */
  const patch = useCallback(
    (id: string, next: Expense | null) =>
      setChanged((c) => ({ base: data, byId: { ...(c && c.base === data ? c.byId : {}), [id]: next } })),
    [data],
  );

  return { query: first as Query<unknown>, rows, hasMore, loadMore, loadingMore, patch, reload: first.reload };
}

/** This month's and last month's transactions, for recent categories and past merchants. */
export function useHistory(): Expense[] {
  const month = istMonth();
  const now = useGet<Expense[] | { data: Expense[] }>('/expenses', { month, limit: 100 });
  const before = useGet<Expense[] | { data: Expense[] }>('/expenses', { month: shiftMonth(month, -1), limit: 100 });
  return useMemo(() => [...listOf(now.data), ...listOf(before.data)], [now.data, before.data]);
}

export function useAccounts() {
  const query = useGet<Account[] | { data: Account[] }>('/accounts');
  const accounts = useMemo(() => listOf(query.data), [query.data]);
  return { accounts, loaded: query.data !== undefined, ready: query.data !== undefined || query.error !== undefined };
}
