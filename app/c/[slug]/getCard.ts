import { cache } from 'react';
import { apiBaseUrl } from '@/lib/env';
import type { PublicCard } from '@/lib/card';

/** The published card, or null when there is none (or its owner turned it off). */
export const getCard = cache(async (slug: string): Promise<PublicCard | null> => {
  // Never cached: turning a card off must take effect at once.
  const res = await fetch(`${apiBaseUrl()}/public/cards/${encodeURIComponent(slug)}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Card request failed (${res.status})`);
  return res.json();
});
