'use client';

import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';
import { safeRedirectPath } from '@/lib/redirect';
import { clearSignedOutReason, setSessionCookie } from '@/lib/session';

export default function AuthLayout({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  // Once signed in, go back to where proxy.ts or an ended session sent us
  // from. Only same-origin relative paths are honoured.
  useEffect(() => {
    if (loading || !user) return;
    clearSignedOutReason();
    // The cookie lasts an hour and may have run out while the user stayed
    // signed in; without it proxy.ts would send them straight back here.
    setSessionCookie();
    router.replace(safeRedirectPath(new URLSearchParams(window.location.search).get('redirect')));
  }, [user, loading, router]);

  if (loading || user) return null;

  return <main className="flex min-h-dvh items-center justify-center p-4">{children}</main>;
}
