'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { AuthProvider } from '@/context/AuthContext';

/**
 * Every page gets AuthProvider as before, except /sites: that area has no
 * accounts, so it must not start Firebase or sync a signed-in user to the API.
 */
export default function AuthOutsideSites({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === '/sites' || pathname?.startsWith('/sites/')) return <>{children}</>;
  return <AuthProvider>{children}</AuthProvider>;
}
