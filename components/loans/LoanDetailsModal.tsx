'use client';

import { useState } from 'react';
import Modal from '@/components/ui/Modal';
import ProgressBar from '@/components/ui/ProgressBar';
import Button from '@/components/ui/Button';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { formatDate } from '@/lib/formatters';
import { useFormatINR } from '@/context/HideAmountsContext';
import { nextDueRow, outstanding, scheduleForLoan, totalPayable, totalRepaid } from '@/lib/emi';
import { Trash2 } from 'lucide-react';
import type { Loan } from '@/types';

interface LoanDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onChanged: () => void;
  onRecordRepayment: (loan: Loan) => void;
  loan: Loan | null;
}

export default function LoanDetailsModal({ isOpen, onClose, onChanged, onRecordRepayment, loan }: LoanDetailsModalProps) {
  const formatINR = useFormatINR();
  const [removingId, setRemovingId] = useState<string | null>(null);
  if (!loan) return null;

  const schedule = scheduleForLoan(loan);
  const next = nextDueRow(loan);
  const payable = totalPayable(loan);
  const paid = totalRepaid(loan.repayments);
  const left = Math.max(0, outstanding(loan));
  const pct = payable > 0 ? (paid / payable) * 100 : 0;
  const repayments = [...(loan.repayments ?? [])].sort((a, b) => b.date.localeCompare(a.date));

  const removeRepayment = async (id: string) => {
    if (!confirm('Remove this repayment from the log? Any linked transaction stays.')) return;
    setRemovingId(id);
    try {
      await api.patch(`/loans/${loan.id}`, {
        repayments: (loan.repayments ?? []).filter((r) => r.id !== id),
      });
      toast.success('Repayment removed');
      onChanged();
    } catch {
      toast.error('Failed to remove repayment');
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={loan.name} size="xl">
      <div className="space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: loan.isEmi ? 'EMI' : 'Total', value: loan.isEmi && schedule.length ? formatINR(schedule[0].emi) : formatINR(payable) },
            { label: 'Next due', value: next ? formatDate(next.dueDate) : loan.repaymentDate && left > 0 ? formatDate(loan.repaymentDate) : '—' },
            { label: 'Paid', value: formatINR(paid) },
            { label: 'Outstanding', value: formatINR(left) },
          ].map(({ label, value }) => (
            <div key={label} className="rounded-xl bg-[#F0F2F6] p-3">
              <p className="text-xs text-[#7B8399]">{label}</p>
              <p className="text-sm font-bold text-[#0D1B3E] mt-0.5">{value}</p>
            </div>
          ))}
        </div>

        <div>
          <ProgressBar value={pct} showLabel />
          <p className="text-xs text-[#7B8399] mt-1">
            {formatINR(paid)} of {formatINR(payable)} repaid
            {schedule.length > 0 && ` · ${schedule.length} instalments at ${loan.interestRate ?? 0}% p.a.`}
          </p>
        </div>

        {schedule.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold text-[#0D1B3E] mb-2">Schedule</h4>
            <div className="max-h-64 overflow-auto rounded-xl border border-[#E4E7EF]">
              <table className="w-full text-xs">
                <thead className="bg-[#F0F2F6] text-[#7B8399] sticky top-0">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium">#</th>
                    <th className="text-left px-3 py-2 font-medium">Due</th>
                    <th className="text-right px-3 py-2 font-medium">EMI</th>
                    <th className="text-right px-3 py-2 font-medium">Interest</th>
                    <th className="text-right px-3 py-2 font-medium">Principal</th>
                    <th className="text-right px-3 py-2 font-medium">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {schedule.map((r) => {
                    const isNext = next?.month === r.month;
                    const isPaid = !next || r.month < next.month;
                    return (
                      <tr
                        key={r.month}
                        className={`border-t border-[#E4E7EF] ${isNext ? 'bg-[#3D7FE8]/10 font-semibold text-[#3D7FE8]' : isPaid ? 'text-[#7B8399]' : 'text-[#0D1B3E]'}`}
                      >
                        <td className="px-3 py-1.5">{r.month}</td>
                        <td className="px-3 py-1.5">{formatDate(r.dueDate)}</td>
                        <td className="px-3 py-1.5 text-right">{formatINR(r.emi)}</td>
                        <td className="px-3 py-1.5 text-right">{formatINR(r.interest)}</td>
                        <td className="px-3 py-1.5 text-right">{formatINR(r.principal)}</td>
                        <td className="px-3 py-1.5 text-right">{formatINR(r.balance)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div>
          <h4 className="text-sm font-semibold text-[#0D1B3E] mb-2">Repayments</h4>
          {repayments.length === 0 ? (
            <p className="text-xs text-[#7B8399]">No repayments recorded yet</p>
          ) : (
            <div className="space-y-1">
              {repayments.map((r) => (
                <div key={r.id} className="flex items-center gap-3 px-3 py-2 rounded-lg bg-[#F0F2F6] text-sm">
                  <span className="text-[#7B8399] w-28">{formatDate(r.date)}</span>
                  <span className="flex-1 truncate text-[#0D1B3E]">{r.note || ''}</span>
                  <span className="font-semibold text-[#0D1B3E]">{formatINR(r.amount)}</span>
                  <button
                    onClick={() => removeRepayment(r.id)}
                    disabled={removingId === r.id}
                    className="p-1 rounded hover:bg-[#C0293E]/10 text-[#7B8399] hover:text-[#C0293E] disabled:opacity-50"
                    title="Remove repayment"
                    aria-label="Remove repayment"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex gap-3">
          <Button variant="ghost" fullWidth onClick={onClose} type="button">
            Close
          </Button>
          {loan.status !== 'PAID' && (
            <Button fullWidth onClick={() => onRecordRepayment(loan)} type="button" id="loan-details-record-btn">
              Record Repayment
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
