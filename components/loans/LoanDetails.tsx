'use client';

import { Check, ChevronDown, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import Amount, { HeroAmount } from '@/components/ui/Amount';
import Button, { IconButton } from '@/components/ui/Button';
import DetailSheet, { Fact, Facts } from '@/components/ui/DetailSheet';
import Menu from '@/components/ui/Menu';
import { fullDay, shortDay } from '@/lib/dates';
import { dueText, isPaid, loanDue, outstanding, rateText, scheduleForLoan, totalPayable } from '@/lib/loans';
import type { Loan, LoanRepayment } from '@/types';
import { LoanProgress, recordLabel } from './LoanCard';

export default function LoanDetails({
  loan, busy, onClose, onEdit, onRecord, onStatus, onDelete, onRemoveRepayment,
}: {
  loan: Loan;
  busy: boolean;
  onClose: () => void;
  onEdit: () => void;
  onRecord: () => void;
  onStatus: (status: Loan['status']) => void;
  onDelete: () => void;
  onRemoveRepayment: (r: LoanRepayment) => void;
}) {
  const paid = isPaid(loan);
  const schedule = scheduleForLoan(loan);
  const emi = schedule.length > 0;
  const due = loanDue(loan);
  const { text, late } = dueText(loan);
  const interest = totalPayable(loan) - loan.principal;
  const given = loan.type === 'GIVEN';
  const repayments = [...(loan.repayments ?? [])].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <DetailSheet
      title={loan.name}
      size="xl"
      onClose={onClose}
      menu={
        <Menu
          label={`Actions for ${loan.name}`}
          items={[
            { label: 'Edit', icon: Pencil, onSelect: onEdit },
            loan.status === 'PAID'
              ? { label: 'Mark active', icon: RotateCcw, disabled: busy, onSelect: () => onStatus('ACTIVE') }
              : { label: 'Mark paid', icon: Check, disabled: busy, onSelect: () => onStatus('PAID') },
            { label: 'Delete', icon: Trash2, danger: true, disabled: busy, onSelect: onDelete },
          ]}
        />
      }
      footer={
        paid ? undefined : (
          <Button type="button" id="loan-details-record-btn" onClick={onRecord} className="max-md:h-11 max-md:w-full">
            {recordLabel(loan)}
          </Button>
        )
      }
    >
      <p className="text-text-secondary">{paid ? 'Paid' : given ? 'Owes you' : 'You owe'}</p>
      <HeroAmount value={paid ? totalPayable(loan) : outstanding(loan)} className={paid ? 'text-text-secondary' : ''} />
      {!paid && <p className="text-caption text-text-secondary">{emi ? 'left to pay, with interest' : given ? 'left to receive' : 'left to pay'}</p>}
      {!paid && <LoanProgress loan={loan} />}

      <div className="mt-4">
        <Facts>
          {!paid && due.emi && (
            <Fact label="Next EMI">
              <Amount value={due.emi.emi} />, <span className={late ? 'text-expense-red' : ''}>{text}</span>
            </Fact>
          )}
          {!paid && due.late >= 2 && (
            <Fact label="Due so far"><Amount value={due.lateAmount} /></Fact>
          )}
          <Fact label={given ? 'Lent' : 'Borrowed'}><Amount value={loan.principal} /></Fact>
          {emi ? (
            <Fact label="Interest over the full term"><Amount value={Math.max(0, interest)} /></Fact>
          ) : (
            !!loan.interestRate && interest > 0.005 && <Fact label="Interest so far"><Amount value={interest} /></Fact>
          )}
          <Fact label="Rate">{rateText(loan)}</Fact>
          {emi && <Fact label="Last EMI">{fullDay(schedule.at(-1)!.dueDate)}</Fact>}
          {!emi && loan.repaymentDate && (
            <Fact label="Due date">
              {fullDay(loan.repaymentDate)}
              {!paid && late && <span className="text-expense-red">, {text.charAt(0).toLowerCase() + text.slice(1)}</span>}
            </Fact>
          )}
          {loan.notes && <Fact label="Note">{loan.notes}</Fact>}
        </Facts>
      </div>

      {emi && (
        <Section title={`Schedule (${schedule.length})`}>
          <div role="region" aria-label="Schedule" tabIndex={0} className="thin-scroll max-h-72 overflow-auto rounded-field">
            <table className="w-full min-w-[34rem] text-meta tabular-nums">
              <thead className="sticky top-0 bg-card text-caption text-text-secondary">
                <tr className="[&>th]:px-2 [&>th]:py-2 [&>th]:font-medium">
                  <th scope="col" className="text-left">EMI</th>
                  <th scope="col" className="text-left">Due</th>
                  <th scope="col" className="text-right">Amount</th>
                  <th scope="col" className="text-right">Interest</th>
                  <th scope="col" className="text-right">Principal</th>
                  <th scope="col" className="text-right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {schedule.map((r) => {
                  const next = due.emi?.month === r.month;
                  const done = paid || !due.emi || r.month < due.emi.month;
                  return (
                    <tr
                      key={r.month}
                      aria-current={next ? 'step' : undefined}
                      className={`border-t border-border-light [&>td]:whitespace-nowrap [&>td]:px-2 [&>td]:py-1.5 ${next ? 'bg-active-nav font-medium' : done ? 'text-text-secondary' : ''}`}
                    >
                      <td>{r.month}{done && <span className="sr-only">, paid</span>}</td>
                      <td>{shortDay(r.dueDate)}</td>
                      <td className="text-right"><Amount value={r.emi} /></td>
                      <td className="text-right"><Amount value={r.interest} /></td>
                      <td className="text-right"><Amount value={r.principal} /></td>
                      <td className="text-right"><Amount value={r.balance} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Section>
      )}

      <Section title={`Repayments (${repayments.length})`}>
        {repayments.length === 0 ? (
          <p className="py-2 text-text-secondary">None recorded yet.</p>
        ) : (
          <ul>
            {repayments.map((r) => (
              <li key={r.id} className="flex min-h-11 items-center gap-3 border-t border-border-light first:border-t-0">
                <span className="min-w-0 flex-1 truncate">
                  {fullDay(r.date)}
                  {r.note && <span className="text-text-secondary">, {r.note}</span>}
                </span>
                <Amount value={r.amount} className="font-medium" />
                <IconButton label={`Remove the repayment of ${shortDay(r.date)}`} disabled={busy} onClick={() => onRemoveRepayment(r)}>
                  <Trash2 size={16} aria-hidden />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </DetailSheet>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="border-t border-border-light">
      <h3>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-11 w-full items-center justify-between font-medium">
          {title}
          <ChevronDown size={18} aria-hidden className={`text-text-secondary transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
        </button>
      </h3>
      {open && <div className="pb-2">{children}</div>}
    </section>
  );
}
