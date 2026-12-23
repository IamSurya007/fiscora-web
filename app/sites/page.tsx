import type { Metadata } from 'next';
import SitesApp from '@/components/sites/SitesApp';

export const metadata: Metadata = {
  title: { absolute: 'Site money book' },
  description: 'Keep each site’s client payments, extras, bills and dues in one place.',
  keywords: null,
  robots: { index: false, follow: false },
};

/** One page for the whole area: its screens switch by URL hash, so they work without a connection. */
export default function SitesPage() {
  return <SitesApp />;
}
