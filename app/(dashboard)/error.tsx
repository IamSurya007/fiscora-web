'use client';

import ErrorView from '@/components/layout/ErrorView';

export default function DashboardError({ error, unstable_retry }: { error: Error; unstable_retry: () => void }) {
  return <ErrorView error={error} retry={unstable_retry} />;
}
