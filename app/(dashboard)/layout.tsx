'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import Sidebar from '@/components/layout/Sidebar';
import Navbar from '@/components/layout/Navbar';
import dynamic from 'next/dynamic';

// The floating AI advisor (and its markdown renderer) isn't needed for first paint.
const RagChatWidget = dynamic(() => import('@/components/ai/RagChatWidget'), { ssr: false });
import { X } from 'lucide-react';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    // AuthContext keeps the proxy's session cookie in step with the user.
    if (!loading && !user) router.replace('/login');
  }, [user, loading, router]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#ECEEF4]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 bg-[#3D7FE8] rounded-2xl animate-pulse" />
          <p className="text-sm text-[#7B8399]">Loading Fiscora...</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="flex h-screen overflow-hidden bg-[#ECEEF4] relative print:block print:h-auto print:overflow-visible print:bg-white">
      {/* Desktop Sidebar */}
      <div className="hidden md:flex flex-shrink-0 print:hidden">
        <Sidebar />
      </div>

      {/* Mobile Sidebar Overlay */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-[#0D1B3E]/60 backdrop-blur-sm animate-fade-in"
            onClick={() => setMobileNavOpen(false)}
          />
          {/* Drawer */}
          <div className="relative h-full animate-slide-up">
            <Sidebar onNavClick={() => setMobileNavOpen(false)} />
            <button
              onClick={() => setMobileNavOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg bg-white/10 text-white hover:bg-white/20 transition-colors"
              aria-label="Close navigation"
            >
              <X size={18} />
            </button>
          </div>
        </div>
      )}

      {/* Main content */}
      <div className="flex flex-col flex-1 overflow-hidden print:block print:overflow-visible">
        <div className="print:hidden"><Navbar onMenuClick={() => setMobileNavOpen(true)} /></div>
        <main className="flex-1 overflow-y-auto p-4 md:p-6 print:overflow-visible print:p-0">
          {children}
        </main>
      </div>

      {/* Floating Fiscora AI RAG Advisor */}
      <div className="print:hidden"><RagChatWidget /></div>
    </div>
  );
}
