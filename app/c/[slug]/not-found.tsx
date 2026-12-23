import Link from 'next/link';

export default function CardNotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-xl font-bold text-[#0D1B3E]">This card isn&apos;t available</h1>
      <p className="max-w-sm text-sm text-[#5B6480]">The link may be mistyped, or its owner has stopped sharing it.</p>
      <Link href="/" className="text-sm font-semibold text-[#2460C0] hover:underline">Go to Fiscora</Link>
    </main>
  );
}
