import type { Metadata } from 'next';
import View from './view';

export const metadata: Metadata = { title: 'Sign in' };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { reason, mode } = await searchParams;
  return <View expired={reason === 'expired'} signup={mode === 'signup'} />;
}
