import type { Metadata } from 'next';
import { LoansAndInvestments, MonthCard, NetWorthCard, RecentTransactions } from '@/components/dashboard/cards';
import PageHeader from '@/components/layout/PageHeader';

export const metadata: Metadata = { title: 'Dashboard' };

/** Each card loads and fails on its own. */
export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" />
      <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] md:gap-4">
        <div className="grid min-w-0 gap-3 md:gap-4">
          <MonthCard />
          <RecentTransactions />
        </div>
        <div className="grid min-w-0 gap-3 md:gap-4">
          <NetWorthCard />
          <LoansAndInvestments />
        </div>
      </div>
    </>
  );
}
