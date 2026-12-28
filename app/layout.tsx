import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { HideAmountsProvider } from '@/context/HideAmountsContext';
import Toasts from '@/components/layout/Toasts';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

export const metadata: Metadata = {
  title: {
    template: '%s | Fiscora',
    default: 'Fiscora — Personal Finance OS',
  },
  description:
    'Manage your expenses, budgets, loans, and investments in one place. Your personal finance operating system.',
  keywords: ['personal finance', 'expense tracker', 'budget', 'investments', 'loans'],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="font-sans">
        <AuthProvider>
          <HideAmountsProvider>{children}</HideAmountsProvider>
          <Toasts />
        </AuthProvider>
      </body>
    </html>
  );
}
