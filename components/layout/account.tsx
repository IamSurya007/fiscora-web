'use client';

import clsx from 'clsx';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export function useAccount() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  const name = user?.displayName || user?.email?.split('@')[0] || 'Account';
  const leave = async () => {
    const done = signOut(); // clears the session cookie before we navigate
    router.replace('/login');
    await done.catch(() => {});
  };
  return { name, email: user?.email ?? '', photo: user?.photoURL ?? null, signOut: () => void leave() };
}

export function Avatar({ name, photo, size = 28 }: { name: string; photo: string | null; size?: number }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size }}
      className={clsx('grid shrink-0 place-items-center overflow-hidden rounded-full bg-border-light font-semibold text-navy', size > 40 ? 'text-heading' : 'text-caption')}
    >
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
      ) : (
        name.charAt(0).toUpperCase()
      )}
    </span>
  );
}
