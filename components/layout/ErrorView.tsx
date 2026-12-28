'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import Button, { buttonClass } from '@/components/ui/Button';

/** A page that broke while drawing. The details go to the console, never the screen. */
export default function ErrorView({ error, retry }: { error: Error; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div role="alert" className="card flex w-full flex-col items-center gap-4 px-6 py-12 text-center">
      <div>
        <h1 className="text-heading">Something went wrong</h1>
        <p className="mt-1 text-text-secondary">This page could not be shown. Your data is safe.</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Link href="/dashboard" className={buttonClass('secondary')}>Go to Dashboard</Link>
        <Button type="button" onClick={retry}>Try again</Button>
      </div>
    </div>
  );
}
