'use client';

import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AiPanelContext } from '@/components/layout/AiPanelContext';
import BottomBar from '@/components/layout/BottomBar';
import PageSkeleton from '@/components/layout/PageSkeleton';
import Sidebar from '@/components/layout/Sidebar';
import ConfirmHost from '@/components/ui/ConfirmHost';
import { useAuth } from '@/context/AuthContext';
import { loginPath } from '@/lib/session';

// The AI panel (and its markdown renderer) is only fetched when first opened.
const AiPanel = dynamic(() => import('@/components/ai/AiPanel'), { ssr: false });

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [ai, setAi] = useState({ open: false, opened: false });

  useEffect(() => {
    // AuthContext keeps the proxy's session cookie in step with the user.
    if (!loading && !user) router.replace(loginPath());
  }, [user, loading, router]);

  const show = useCallback(() => setAi({ open: true, opened: true }), []);
  const hide = useCallback(() => setAi((s) => ({ ...s, open: false })), []);
  const panel = useMemo(() => ({ open: ai.open, show }), [ai.open, show]);

  if (!loading && !user) return null;

  return (
    <AiPanelContext.Provider value={panel}>
      <a
        href="#content"
        className="fixed left-4 top-4 z-80 -translate-y-20 rounded-full bg-navy px-4 py-2 font-medium text-white focus:translate-y-0 print:hidden"
      >
        Skip to content
      </a>
      <div className="flex min-h-dvh print:block">
        <Sidebar />
        <main
          id="content"
          tabIndex={-1}
          className="min-w-0 flex-1 px-4 pb-24 pt-2 outline-none md:px-6 lg:pb-8 lg:pt-4 print:p-0"
        >
          <div className="mx-auto max-w-[1120px]">{loading ? <PageSkeleton /> : children}</div>
        </main>
      </div>
      <BottomBar />
      {ai.opened && user && <AiPanel open={ai.open} onClose={hide} />}
      <ConfirmHost />
    </AiPanelContext.Provider>
  );
}
