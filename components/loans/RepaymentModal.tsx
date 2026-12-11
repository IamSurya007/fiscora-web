'use client';

import { useEffect, useState } from 'react';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Button from '@/components/ui/Button';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { useFormatINR } from '@/context/HideAmountsContext';
import { nextDueRow, outstanding } from '@/lib/emi';
import type { Account, Loan } from '@/types';

interface RepaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  loan: Loan | null;
}

/** System category for the linked transaction: EMI out for TAKEN, money in for GIVEN. */
export function repaymentCategory(type: Loan['type']) {
  return type === 'TAKEN'
    ? { category: 'Loans & Bills', categoryId: 'finance', subcategoryId: 'finance.loan_emi', isCredit: false }
    : { category: 'Income', categoryId: 'income', subcategoryId: 'income.received', isCredit: true };
}

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function RepaymentModal({ isOpen, onClose, onSuccess, loan }: RepaymentModalProps) {
  const formatINR = useFormatINR();
  // Mount with key={loan.id} so the form starts fresh for each loan.
  const left = loan ? Math.max(0, outstanding(loan)) : 0;
  const [amount, setAmount] = useState(() => {
    if (!loan) return '';
    const suggested = Math.min(nextDueRow(loan)?.emi ?? left, left);
    return suggested > 0 ? String(suggested) : '';
  });
  const [date, setDate] = useState(today());
  const [note, setNote] = useState('');
  const [alsoTransaction, setAlsoTransaction] = useState(true);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountId, setAccountId] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    api
      .get('/accounts')
      .then((res) => {
        const list: Account[] = Array.isArray(res.data) ? res.data : res.data?.data || [];
        setAccounts(list);
        setAccountId((prev) => prev || list[0]?.id || '');
      })
      .catch(() => setAccounts([]));
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loan) return;
    const value = Number(amount);
    if (!(value > 0)) {
      toast.error('Enter a valid amount');
      return;
    }
    setLoading(true);
    try {
      await api.post(`/loans/${loan.id}/repayments`, {
        date,
        amount: value,
        note: note.trim() || undefined,
      });
      if (alsoTransaction) {
        const cat = repaymentCategory(loan.type);
        try {
          await api.post('/expenses', {
            amount: value,
            isCredit: cat.isCredit,
            category: cat.category,
            categoryId: cat.categoryId,
            subcategoryId: cat.subcategoryId,
            note: note.trim() || `${loan.type === 'TAKEN' ? 'Repayment to' : 'Repayment from'} ${loan.name}`,
            merchant: loan.name,
            date: new Date(`${date}T12:00:00`).toISOString(),
            ...(accountId ? { accountId } : {}),
          });
        } catch {
          toast.error('Repayment saved, but the transaction could not be added');
        }
      }
      toast.success('Repayment recorded');
      onSuccess();
      onClose();
    } catch {
      toast.error('Failed to record repayment');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Record Repayment" size="md">
      {loan && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-sm text-[#7B8399]">
            {loan.name} · {formatINR(left)} outstanding
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Input
              id="repayment-amount"
              label="Amount (₹)"
              type="number"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
            <Input
              id="repayment-date"
              label="Date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
          <Input
            id="repayment-note"
            label="Note (optional)"
            placeholder="e.g. March EMI"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <label className="flex items-start gap-2 text-sm text-[#0D1B3E] cursor-pointer select-none">
            <input
              id="repayment-also-transaction"
              type="checkbox"
              className="w-4 h-4 mt-0.5 accent-[#3D7FE8]"
              checked={alsoTransaction}
              onChange={(e) => setAlsoTransaction(e.target.checked)}
            />
            <span>
              Also record as a transaction
              <span className="block text-xs text-[#7B8399]">
                {loan.type === 'TAKEN' ? 'Adds an expense (Loan EMI)' : 'Adds income (Received from People)'}
              </span>
            </span>
          </label>
          {alsoTransaction && accounts.length > 0 && (
            <Select
              id="repayment-account"
              label="Account"
              options={accounts.map((a) => ({ value: a.id, label: a.name }))}
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
            />
          )}
          <div className="flex gap-3 pt-2">
            <Button variant="ghost" fullWidth onClick={onClose} disabled={loading} type="button">
              Cancel
            </Button>
            <Button type="submit" fullWidth loading={loading} id="repayment-submit-btn">
              Save Repayment
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
