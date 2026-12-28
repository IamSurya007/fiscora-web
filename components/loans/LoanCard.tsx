'use client';

import clsx from 'clsx';
import Amount, { useSpokenAmount } from '@/components/ui/Amount';
import Button from '@/components/ui/Button';
import { RowIcon } from '@/components/ui/Card';
import ProgressBar from '@/components/ui/ProgressBar';
import { useHideAmounts } from '@/context/HideAmountsContext';
import { formatINR } from '@/lib/formatters';
import { dueText, isPaid, loanCaption, loanDue, outstanding, totalPayable, totalRepaid } from '@/lib/loans';
import type { Loan } from '@/types';

export const recordLabel = (loan: Loan) => (loan.type === 'GIVEN' ? 'Record money received' : 'Record repayment');

/** "₹2,87,240 paid", "of ₹8,61,688.11" and the bar above them. Nothing until something is paid. */
export function LoanProgress({ loan }: { loan: Loan }) {
  const { hidden } = useHideAmounts();
  const paid = totalRepaid(loan.repayments);
  const payable = totalPayable(loan);
  if (paid <= 0) return null;
  const word = loan.type === 'GIVEN' ? 'received' : 'paid';
  return (
    <>
      <ProgressBar className="mb-2 mt-3" label={`Share ${word}`} value={payable > 0 ? (paid / payable) * 100 : 100} hideValue={hidden} />
      <div className="flex flex-wrap justify-between gap-x-3 text-caption text-text-secondary">
        <span><Amount value={paid} /> {word}</span>
        <span>of <Amount value={payable} /></span>
      </div>
    </>
  );
}

/** What comes next: when, and how much when that is not all that is left. */
export function NextStep({ loan }: { loan: Loan }) {
  const due = loanDue(loan);
  const { text, late } = dueText(loan);
  return (
    <div className="min-w-0">
      <p className={clsx(late ? 'font-medium text-expense-red' : due.date ? 'text-navy' : 'text-text-secondary')}>{text}</p>
      {due.emi && (due.late >= 2 || late || due.soon) && (
        <p className="text-caption text-text-secondary">
          {due.late >= 2 ? <><Amount value={due.lateAmount} /> in all</> : <>EMI <Amount value={due.emi.emi} /></>}
        </p>
      )}
    </div>
  );
}

export default function LoanCard({ loan, onOpen, onRecord }: { loan: Loan; onOpen: () => void; onRecord: () => void }) {
  const spoken = useSpokenAmount();
  const { hidden } = useHideAmounts();
  const paid = isPaid(loan);
  const due = loanDue(loan);
  const { text } = dueText(loan);
  const left = outstanding(loan);
  const given = loan.type === 'GIVEN';
  const amount = paid ? totalPayable(loan) : left;
  const chars = formatINR(amount, { hidden }).length;
  const label = [
    loan.name,
    paid ? `${spoken(amount)}, paid` : `${given ? 'owes you' : 'you owe'} ${spoken(left)}`,
    loanCaption(loan),
    !paid && due.emi && `EMI ${spoken(due.emi.emi)}`,
    !paid && text.charAt(0).toLowerCase() + text.slice(1),
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <li className="card relative flex flex-col p-[16px] transition-colors duration-[120ms] hover:bg-row-hover">
      <button type="button" onClick={onOpen} aria-label={label} className="absolute inset-0 rounded-card focus-visible:outline-offset-0" />
      {/* The button above covers the card; everything here is only looked at, except the one real button. */}
      <div aria-hidden className={clsx('pointer-events-none flex gap-3', chars > 14 && 'max-[359px]:flex-wrap')}>
        <RowIcon>{loan.name.trim().charAt(0).toUpperCase() || '?'}</RowIcon>
        <div className="min-w-0 flex-1">
          <p className="truncate text-stat font-medium!">{loan.name}</p>
          <p className="truncate text-caption text-text-secondary">{loanCaption(loan)}</p>
        </div>
        <div className="shrink-0 text-right">
          <Amount value={amount} className={clsx('block text-heading', paid && 'text-text-secondary')} />
          <p className="text-caption text-text-secondary">{paid ? 'paid' : 'left'}</p>
        </div>
      </div>
      {!paid && (
        <>
          <div aria-hidden className="pointer-events-none">
            <LoanProgress loan={loan} />
          </div>
          <div className="mt-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-2 pt-3">
            <div aria-hidden className="pointer-events-none min-w-0">
              <NextStep loan={loan} />
            </div>
            {due.soon && (
              <Button type="button" size="sm" variant="secondary" onClick={onRecord} aria-label={`${recordLabel(loan)}: ${loan.name}`} className="relative">
                {recordLabel(loan)}
              </Button>
            )}
          </div>
        </>
      )}
    </li>
  );
}
