'use client';

import { HandCoins } from 'lucide-react';
import { useState } from 'react';
import PageHeader, { AddButton } from '@/components/layout/PageHeader';
import LoanCard from '@/components/loans/LoanCard';
import LoanDetails from '@/components/loans/LoanDetails';
import LoanModal from '@/components/loans/LoanModal';
import RepaymentModal from '@/components/loans/RepaymentModal';
import { listOf } from '@/components/transactions/useTransactions';
import Amount, { HeroAmount } from '@/components/ui/Amount';
import Button from '@/components/ui/Button';
import { Stat, Stats } from '@/components/ui/Card';
import { confirmAction } from '@/components/ui/confirm';
import Fold, { CardGroup, Cards } from '@/components/ui/Fold';
import { Async, EmptyState, RowsSkeleton, StatsSkeleton } from '@/components/ui/States';
import { useFormatINR } from '@/context/HideAmountsContext';
import api, { apiMessage } from '@/lib/api';
import { shortDay } from '@/lib/dates';
import { loanGroups, loanSummary } from '@/lib/loans';
import { notify } from '@/lib/notify';
import { removeItem } from '@/lib/remove';
import { useGet } from '@/lib/useGet';
import type { Loan, LoanRepayment } from '@/types';

export default function LoansView() {
  const formatINR = useFormatINR();
  const query = useGet<Loan[] | { data: Loan[] }>('/loans');
  const loans = listOf(query.data);
  const [openId, setOpenId] = useState<string | null>(null);
  const [recordId, setRecordId] = useState<string | null>(null);
  // undefined: closed, null: a new loan.
  const [editing, setEditing] = useState<Loan | null | undefined>();
  const [busy, setBusy] = useState(false);
  const opened = loans.find((l) => l.id === openId);
  const recording = loans.find((l) => l.id === recordId);

  const change = async (loan: Loan, body: object, done: string, failed: string) => {
    if (busy) return;
    setBusy(true);
    try {
      const { data } = await api.patch<Loan>(`/loans/${loan.id}`, body);
      query.setData((d) => listOf(d).map((l) => (l.id === loan.id ? data : l)));
      notify.success(done);
    } catch (err) {
      notify.error(apiMessage(err, failed));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (loan: Loan) => {
    const n = loan.repayments?.length ?? 0;
    const gone = await removeItem({
      url: `/loans/${loan.id}`,
      title: `Delete ${loan.name}?`,
      body: `${n ? `The loan and its ${n} repayment${n === 1 ? '' : 's'} will be deleted.` : 'The loan will be deleted.'} Transactions stay. This can't be undone.`,
      done: 'Loan deleted',
      failed: "Couldn't delete the loan.",
    });
    if (!gone) return;
    setOpenId(null);
    setEditing(undefined);
    query.reload();
  };

  const removeRepayment = async (loan: Loan, r: LoanRepayment) => {
    const sure = await confirmAction({
      title: `Remove the repayment of ${shortDay(r.date)}?`,
      body: `${formatINR(r.amount)} will be added back to what is left. A transaction added with it stays.`,
      confirmLabel: 'Remove',
      danger: true,
    });
    if (sure) await change(loan, { repayments: (loan.repayments ?? []).filter((x) => x.id !== r.id) }, 'Repayment removed', "Couldn't remove the repayment.");
  };

  return (
    <>
      <PageHeader title="Loans" action={<AddButton id="add-loan-btn" label="Add loan" onClick={() => setEditing(null)} />} />
      <Async
        query={query}
        what="your loans"
        skeleton={
          <div className="space-y-3 md:space-y-4">
            <div className="card pt-4"><StatsSkeleton /></div>
            <div className="card py-2"><RowsSkeleton rows={3} /></div>
          </div>
        }
      >
        {() => <Loans loans={loans} onAdd={() => setEditing(null)} onOpen={setOpenId} onRecord={setRecordId} />}
      </Async>

      {opened && !recording && editing === undefined && (
        <LoanDetails
          key={opened.id}
          loan={opened}
          busy={busy}
          onClose={() => setOpenId(null)}
          onEdit={() => setEditing(opened)}
          onRecord={() => setRecordId(opened.id)}
          onStatus={(status) => void change(opened, { status }, status === 'PAID' ? 'Marked paid' : 'Marked active', "Couldn't change the loan.")}
          onDelete={() => void remove(opened)}
          onRemoveRepayment={(r) => void removeRepayment(opened, r)}
        />
      )}
      {recording && <RepaymentModal key={recording.id} loan={recording} onClose={() => setRecordId(null)} onSaved={query.reload} />}
      {editing !== undefined && (
        <LoanModal loan={editing} onClose={() => setEditing(undefined)} onSaved={query.reload} onDelete={editing ? () => void remove(editing) : undefined} />
      )}
    </>
  );
}

function Loans({ loans, onAdd, onOpen, onRecord }: { loans: Loan[]; onAdd: () => void; onOpen: (id: string) => void; onRecord: (id: string) => void }) {
  if (loans.length === 0) {
    return (
      <div className="card">
        <EmptyState icon={HandCoins} action={<Button type="button" size="sm" variant="secondary" onClick={onAdd}>Add loan</Button>}>
          Add money you borrowed or lent to see what is left and when it is due.
        </EmptyState>
      </div>
    );
  }
  const { borrowed, lent, paid } = loanGroups(loans);
  const { owedLabel, owed, due, toReceive, until } = loanSummary(loans);
  const cards = (list: Loan[]) => list.map((l) => <LoanCard key={l.id} loan={l} onOpen={() => onOpen(l.id)} onRecord={() => onRecord(l.id)} />);
  return (
    <div className="space-y-4 md:space-y-6" id="loans-list">
      <section aria-label="Summary" className="card p-4">
        <p className="text-caption text-text-secondary">{owedLabel}</p>
        <HeroAmount value={owed} />
        <Stats className="mt-4">
          <Stat label={`Due by ${shortDay(until)}`}><Amount value={due} /></Stat>
          <Stat label="Owed to you"><Amount value={toReceive} /></Stat>
        </Stats>
      </section>
      {borrowed.length > 0 && <CardGroup title="Borrowed">{cards(borrowed)}</CardGroup>}
      {lent.length > 0 && <CardGroup title="Lent">{cards(lent)}</CardGroup>}
      {paid.length > 0 && (
        <Fold title={`Paid (${paid.length})`}>
          <Cards>{cards(paid)}</Cards>
        </Fold>
      )}
    </div>
  );
}
