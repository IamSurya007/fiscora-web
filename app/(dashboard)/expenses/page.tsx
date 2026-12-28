import type { Metadata } from 'next';
import View from './view';

export const metadata: Metadata = { title: 'Transactions' };

const one = (value: string | string[] | undefined) => (typeof value === 'string' ? value : '');

/** /expenses?month=2026-12&category=food opens that month and category, e.g. from a budget. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { month, category } = await searchParams;
  const start = { month: /^\d{4}-(0[1-9]|1[0-2])$/.test(one(month)) ? one(month) : '', category: one(category).slice(0, 64) };
  return <View key={`${start.month}-${start.category}`} start={start} />;
}
