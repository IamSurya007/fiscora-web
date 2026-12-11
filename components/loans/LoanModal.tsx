'use client';

import { useState, useEffect } from 'react';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Button from '@/components/ui/Button';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import type { Loan } from '@/types';
import { buildSchedule, computeEmi } from '@/lib/emi';
import { useFormatINR } from '@/context/HideAmountsContext';

interface LoanFormData {
  type: 'TAKEN' | 'GIVEN';
  name: string;
  principal: string;
  total: string;
  repaymentDate: string;
  notes: string;
  isEmi: boolean;
  interestRate: string;
  tenureMonths: string;
  emiAmount: string;
  emiStartDate: string;
}

const emptyForm: LoanFormData = {
  type: 'TAKEN',
  name: '',
  principal: '',
  total: '',
  repaymentDate: '',
  notes: '',
  isEmi: false,
  interestRate: '',
  tenureMonths: '',
  emiAmount: '',
  emiStartDate: '',
};

interface LoanModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  loan?: Loan | null;
}

function formatDateForInput(dateStr?: string | null) {
  if (!dateStr) return '';
  return dateStr.slice(0, 10);
}

export default function LoanModal({ isOpen, onClose, onSuccess, loan }: LoanModalProps) {
  const formatINR = useFormatINR();
  const isEdit = !!loan?.id;
  const [form, setForm] = useState<LoanFormData>(emptyForm);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (loan) {
      setForm({
        type: loan.type || 'TAKEN',
        name: loan.name || '',
        principal: loan.principal !== undefined ? loan.principal.toString() : '',
        total: loan.total !== undefined ? loan.total.toString() : '',
        repaymentDate: formatDateForInput(loan.repaymentDate),
        notes: loan.notes || '',
        isEmi: !!loan.isEmi,
        interestRate: loan.interestRate ? loan.interestRate.toString() : '',
        tenureMonths: loan.tenureMonths ? loan.tenureMonths.toString() : '',
        emiAmount: loan.emiAmount ? loan.emiAmount.toString() : '',
        emiStartDate: formatDateForInput(loan.emiStartDate),
      });
    } else {
      setForm(emptyForm);
    }
  }, [loan, isOpen]);

  const principalNum = Number(form.principal) || 0;
  const rateNum = Number(form.interestRate) || 0;
  const tenureNum = Math.round(Number(form.tenureMonths) || 0);
  const emiOverride = Number(form.emiAmount) > 0 ? Number(form.emiAmount) : null;
  const computedEmi = computeEmi(principalNum, rateNum, tenureNum);
  const emiSchedule = form.isEmi && form.emiStartDate
    ? buildSchedule({
        principal: principalNum,
        annualRatePercent: rateNum,
        tenureMonths: tenureNum,
        startDate: form.emiStartDate,
        emiOverride,
      })
    : [];
  const emiTotal = Math.round(emiSchedule.reduce((s, r) => s + r.emi, 0) * 100) / 100;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.isEmi && (!tenureNum || !form.emiStartDate)) {
      toast.error('Enter the tenure and first EMI date');
      return;
    }
    setLoading(true);
    try {
      const payload = {
        type: form.type,
        name: form.name.trim(),
        principal: Number(form.principal),
        total: form.isEmi && emiTotal > 0 ? emiTotal : Number(form.total) || Number(form.principal),
        repaymentDate: form.repaymentDate ? new Date(form.repaymentDate).toISOString() : undefined,
        notes: form.notes.trim() || undefined,
        isEmi: form.isEmi,
        ...(form.isEmi
          ? {
              interestRate: rateNum,
              tenureMonths: tenureNum,
              emiAmount: emiOverride,
              emiStartDate: form.emiStartDate,
              emiDayOfMonth: Number(form.emiStartDate.slice(8, 10)),
            }
          : {}),
      };

      if (isEdit) {
        await api.patch(`/loans/${loan!.id}`, payload);
        toast.success('Loan updated!');
      } else {
        await api.post('/loans', payload);
        toast.success('Loan added!');
      }
      onSuccess();
      onClose();
    } catch {
      toast.error(isEdit ? 'Failed to update loan' : 'Failed to add loan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={isEdit ? 'Edit Loan' : 'Add Loan'} size="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Select
          id="loan-type"
          label="Type"
          options={[
            { value: 'TAKEN', label: 'Taken (I owe)' },
            { value: 'GIVEN', label: 'Given (They owe me)' },
          ]}
          value={form.type}
          onChange={(e) => setForm({ ...form, type: e.target.value as 'TAKEN' | 'GIVEN' })}
          required
        />
        <Input
          id="loan-name"
          label="Person / Description"
          placeholder="e.g. Rahul Singh"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          required
        />
        <div className={form.isEmi ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-2 gap-3'}>
          <Input
            id="loan-principal"
            label="Principal (₹)"
            type="number"
            min="0"
            step="0.01"
            placeholder="0"
            value={form.principal}
            onChange={(e) => setForm({ ...form, principal: e.target.value })}
            required
          />
          {!form.isEmi && (
            <Input
              id="loan-total"
              label="Total with Interest (₹)"
              type="number"
              min="0"
              step="0.01"
              placeholder="Same as principal if none"
              value={form.total}
              onChange={(e) => setForm({ ...form, total: e.target.value })}
            />
          )}
        </div>
        <label className="flex items-center gap-2 text-sm text-[#0D1B3E] cursor-pointer select-none">
          <input
            id="loan-is-emi"
            type="checkbox"
            className="w-4 h-4 accent-[#3D7FE8]"
            checked={form.isEmi}
            onChange={(e) => setForm({ ...form, isEmi: e.target.checked })}
          />
          Repaid in monthly EMIs
        </label>
        {form.isEmi && (
          <div className="space-y-3 rounded-xl bg-[#F0F2F6] p-3">
            <div className="grid grid-cols-2 gap-3">
              <Input
                id="loan-interest-rate"
                label="Interest Rate (% p.a.)"
                type="number"
                min="0"
                step="0.01"
                placeholder="0"
                value={form.interestRate}
                onChange={(e) => setForm({ ...form, interestRate: e.target.value })}
              />
              <Input
                id="loan-tenure"
                label="Tenure (months)"
                type="number"
                min="1"
                step="1"
                placeholder="e.g. 24"
                value={form.tenureMonths}
                onChange={(e) => setForm({ ...form, tenureMonths: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                id="loan-emi-start"
                label="First EMI Date"
                type="date"
                value={form.emiStartDate}
                onChange={(e) => setForm({ ...form, emiStartDate: e.target.value })}
                required
              />
              <Input
                id="loan-emi-amount"
                label="EMI (₹, optional)"
                type="number"
                min="0"
                step="0.01"
                placeholder={computedEmi > 0 ? computedEmi.toString() : 'Auto'}
                value={form.emiAmount}
                onChange={(e) => setForm({ ...form, emiAmount: e.target.value })}
              />
            </div>
            <p className="text-xs text-[#7B8399]">
              {computedEmi > 0
                ? `Calculated EMI ${formatINR(computedEmi)}${emiOverride ? ' · using your EMI' : ''}${
                    emiTotal > 0 ? ` · ${formatINR(emiTotal)} payable over ${emiSchedule.length} months` : ''
                  }`
                : 'Enter principal and tenure to calculate the EMI'}
            </p>
          </div>
        )}
        <Input
          id="loan-repayment-date"
          label="Repayment Date"
          type="date"
          value={form.repaymentDate}
          onChange={(e) => setForm({ ...form, repaymentDate: e.target.value })}
        />
        <Input
          id="loan-notes"
          label="Notes (optional)"
          placeholder="Any additional info..."
          value={form.notes}
          onChange={(e) => setForm({ ...form, notes: e.target.value })}
        />
        <div className="flex gap-3 pt-2">
          <Button variant="ghost" fullWidth onClick={onClose} disabled={loading} type="button">
            Cancel
          </Button>
          <Button type="submit" fullWidth loading={loading} id="loan-submit-btn">
            {isEdit ? 'Update Loan' : 'Add Loan'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
