'use client';

import { CalendarClock, CreditCard, HandCoins, Landmark, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import PageHeader from '@/components/layout/PageHeader';
import Amount, { HeroAmount, useSpokenAmount } from '@/components/ui/Amount';
import { buttonClass } from '@/components/ui/Button';
import { Row, RowIcon, Rows, SectionCard } from '@/components/ui/Card';
import { Async, EmptyState, RowsSkeleton, StatsSkeleton } from '@/components/ui/States';
import { groupBills, type UpcomingBill } from '@/lib/bills';
import { dueLabel } from '@/lib/dates';
import { useGet } from '@/lib/useGet';

const icons = { recurring: RefreshCw, card: CreditCard, loan: Landmark };
const kinds = { recurring: 'Recurring', card: 'Card bill', loan: 'Loan' };
/** Loans and cards have a page; a recurring payment is only a pattern in the history. */
const pages = { recurring: undefined, card: '/accounts', loan: '/loans' };

/**
 * Everything expected in the next 45 days: subscriptions and other recurring
 * charges detected from history, card bills and loan dues, plus overdue loans.
 */
export default function BillsView() {
  const query = useGet<UpcomingBill[]>('/bills/upcoming', { days: 45 });
  return (
    <div className="mx-auto max-w-[720px]">
      <PageHeader title="Bills" />
      <Async
        query={query}
        what="your bills"
        skeleton={
          <div className="space-y-3 md:space-y-4">
            <div className="card pt-4">
              <StatsSkeleton stats={0} />
            </div>
            <div className="card pt-11">
              <RowsSkeleton />
            </div>
          </div>
        }
      >
        {(data) => <Bills bills={Array.isArray(data) ? data : []} />}
      </Async>
    </div>
  );
}

function Bills({ bills }: { bills: UpcomingBill[] }) {
  if (bills.length === 0) {
    return (
      <div className="card">
        <EmptyState icon={CalendarClock} action={<Link href="/accounts" className={buttonClass('secondary', 'sm')}>Go to Accounts</Link>}>
          Nothing due in the next 45 days. Set a payment due day on your credit cards to see card bills here.
        </EmptyState>
      </div>
    );
  }
  const { total, groups } = groupBills(bills);
  return (
    <div className="space-y-3 md:space-y-4">
      <div className="card p-4">
        <p className="text-caption text-text-secondary">Due in the next 45 days</p>
        <HeroAmount value={total} />
      </div>
      {groups.map((g) => (
        <SectionCard key={g.title} title={g.title}>
          <Rows>
            {g.bills.map((b, i) => (
              <BillRow key={`${b.kind}-${b.name}-${b.dueDate}-${i}`} bill={b} />
            ))}
          </Rows>
        </SectionCard>
      ))}
    </div>
  );
}

function BillRow({ bill: b }: { bill: UpcomingBill }) {
  const spoken = useSpokenAmount();
  const incoming = b.direction === 'in';
  const Icon = incoming ? HandCoins : (icons[b.kind] ?? RefreshCw);
  const due = dueLabel(b.dueDate);
  const kind = incoming ? 'Owed to you' : (kinds[b.kind] ?? 'Bill');
  return (
    <Row
      icon={
        <RowIcon>
          <Icon size={18} />
        </RowIcon>
      }
      title={b.name}
      caption={
        <>
          <span className={due.startsWith('Overdue') ? 'text-expense-red' : undefined}>{due}</span>, {kind}
          {b.cadence ? `, ${b.cadence}` : ''}
        </>
      }
      value={<Amount value={b.amount} className={incoming ? 'text-text-secondary' : undefined} />}
      href={pages[b.kind]}
      label={`${b.name}, ${kind}, ${spoken(b.amount)}, ${due}`}
    />
  );
}
