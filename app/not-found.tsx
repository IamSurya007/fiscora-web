import type { Metadata } from 'next';
import Logo from '@/components/layout/Logo';
import NotFound from '@/components/ui/NotFound';

export const metadata: Metadata = { title: 'Page not found' };

export default function RootNotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[440px] flex-col items-center justify-center gap-6 p-4">
      <Logo />
      <h1 className="sr-only">This page doesn&apos;t exist</h1>
      <div className="w-full">
        <NotFound href="/dashboard" link="Go to Dashboard" />
      </div>
    </main>
  );
}
