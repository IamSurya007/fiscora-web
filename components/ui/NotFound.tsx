import Link from 'next/link';
import { buttonClass } from './Button';

/** For an address or a record that is not there, with a way on. */
export default function NotFound({ title = "This page doesn't exist", href, link }: { title?: string; href: string; link: string }) {
  return (
    <div className="card flex flex-col items-center gap-4 px-6 py-12 text-center">
      <div>
        <p className="text-heading">{title}</p>
        <p className="mt-1 text-text-secondary">It may have been deleted, or the address may be wrong.</p>
      </div>
      <Link href={href} className={buttonClass('secondary')}>
        {link}
      </Link>
    </div>
  );
}
