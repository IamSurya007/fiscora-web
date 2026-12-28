'use client';

import ErrorView from '@/components/layout/ErrorView';

export default function RootError({ error, unstable_retry }: { error: Error; unstable_retry: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[440px] items-center justify-center p-4">
      <ErrorView error={error} retry={unstable_retry} />
    </main>
  );
}
