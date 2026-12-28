import Link from 'next/link';
import { buttonClass } from '@/components/ui/Button';

export default function CardNotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="card flex w-full max-w-[400px] flex-col items-center gap-4 p-6 text-center">
        <div>
          <h1 className="text-heading">This card isn&apos;t available</h1>
          <p className="mt-1 text-text-secondary">The link may be mistyped, or its owner has stopped sharing it.</p>
        </div>
        <Link href="/" className={buttonClass('secondary')}>Go to Fiscora</Link>
      </div>
    </main>
  );
}
