'use client';

import { useState, useEffect } from 'react';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Button from '@/components/ui/Button';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import type { Investment } from '@/types';

const typeOptions = [
  { value: 'RD', label: 'Recurring Deposit (RD)' },
  { value: 'SIP', label: 'SIP' },
  { value: 'MF', label: 'Mutual Fund (MF)' },
  { value: 'FD', label: 'Fixed Deposit (FD)' },
  { value: 'PPF', label: 'PPF' },
  { value: 'OTHER', label: 'Other' },
];

interface InvestmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  investment?: Investment | null;
}

function calcRDMaturity(monthly: number, months: number, rate: number): number {
  if (!monthly || !months || !rate) return 0;
  const r = rate / 100 / 4;
  const n = months / 3;
  return Math.round((monthly * (Math.pow(1 + r, n) - 1)) / (1 - Math.pow(1 + r, -1 / 3)));
}

function formatDateForInput(dateStr?: string) {
  if (!dateStr) return '';
  return dateStr.slice(0, 10);
}

export default function InvestmentModal({
  isOpen,
  onClose,
  onSuccess,
  investment,
}: InvestmentModalProps) {
  const isEdit = !!investment?.id;
  const [form, setForm] = useState({
    type: 'RD',
    name: '',
    monthlyAmount: '',
    principal: '',
    durationMonths: '',
    interestRate: '',
    startDate: '',
    maturityDate: '',
    maturityAmount: '',
    currentValue: '',
    institution: '',
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (investment) {
      setForm({
        type: investment.type || 'RD',
        name: investment.name || '',
        monthlyAmount: investment.monthlyAmount !== undefined ? investment.monthlyAmount.toString() : '',
        principal: investment.principal !== undefined ? investment.principal.toString() : '',
        durationMonths: investment.durationMonths !== undefined ? investment.durationMonths.toString() : '',
        interestRate: investment.interestRate !== undefined ? investment.interestRate.toString() : '',
        startDate: formatDateForInput(investment.startDate),
        maturityDate: formatDateForInput(investment.maturityDate),
        maturityAmount: investment.maturityAmount !== undefined ? investment.maturityAmount.toString() : '',
        institution: investment.institution || '',
        currentValue: investment.currentValue != null ? String(investment.currentValue) : '',
      });
    } else {
      setForm({
        type: 'RD',
        name: '',
        monthlyAmount: '',
        principal: '',
        durationMonths: '',
        interestRate: '',
        startDate: '',
        maturityDate: '',
        maturityAmount: '',
        currentValue: '',
        institution: '',
      });
    }
  }, [investment, isOpen]);

  // Auto-calculate maturity for RD if user hasn't overridden
  useEffect(() => {
    if (
      form.type === 'RD' &&
      form.monthlyAmount &&
      form.durationMonths &&
      form.interestRate &&
      !isEdit &&
      !form.maturityAmount
    ) {
      const calc = calcRDMaturity(
        Number(form.monthlyAmount),
        Number(form.durationMonths),
        Number(form.interestRate)
      );
      if (calc > 0) setForm((f) => ({ ...f, maturityAmount: calc.toString() }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.monthlyAmount, form.durationMonths, form.interestRate, form.type]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      // The API requires name, amounts and both dates; derive what the form can.
      const monthly = form.monthlyAmount ? Number(form.monthlyAmount) : 0;
      const months = form.durationMonths ? Number(form.durationMonths) : 0;
      const principal = form.principal ? Number(form.principal) : monthly * months;
      const start = form.startDate ? new Date(form.startDate) : new Date();
      const maturity = form.maturityDate
        ? new Date(form.maturityDate)
        : new Date(start.getFullYear(), start.getMonth() + months, start.getDate());
      const payload = {
        type: form.type,
        name: form.name.trim() || form.institution.trim() || form.type,
        monthlyAmount: monthly,
        principal,
        durationMonths: form.durationMonths ? Number(form.durationMonths) : undefined,
        interestRate: form.interestRate ? Number(form.interestRate) : undefined,
        startDate: start.toISOString(),
        maturityDate: maturity.toISOString(),
        maturityAmount: form.maturityAmount ? Number(form.maturityAmount) : undefined,
        institution: form.institution ? form.institution.trim() : undefined,
        currentValue: form.currentValue !== '' ? Number(form.currentValue) : undefined,
      };

      if (isEdit) {
        await api.patch(`/investments/${investment!.id}`, payload);
        toast.success('Investment updated!');
      } else {
        await api.post('/investments', payload);
        toast.success('Investment added!');
      }
      onSuccess();
      onClose();
    } catch (err) {
      // Show the API's validation message instead of hiding it.
      const msg = (err as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
      const detail = Array.isArray(msg) ? msg.join(', ') : msg;
      toast.error(
        `${isEdit ? 'Failed to update investment' : 'Failed to add investment'}${detail ? `: ${detail}` : ''}`,
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Edit Investment' : 'Add Investment'}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Select
            id="inv-type"
            label="Type"
            options={typeOptions}
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value, maturityAmount: '' })}
          />
          <Input
            id="inv-institution"
            label="Institution"
            placeholder="e.g. SBI, HDFC"
            value={form.institution}
            onChange={(e) => setForm({ ...form, institution: e.target.value })}
          />
        </div>

        <Input
          id="inv-current-value"
          label="Current value (₹, optional)"
          type="number"
          min="0"
          placeholder="Latest value from your statement or app"
          value={form.currentValue}
          onChange={(e) => setForm({ ...form, currentValue: e.target.value })}
        />

        <Input
          id="inv-name"
          label="Name"
          placeholder="e.g. Emergency RD, Nifty 50 SIP"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />

        <div className="grid grid-cols-2 gap-3">
          {(form.type === 'RD' || form.type === 'SIP') && (
            <Input
              id="inv-monthly"
              label="Monthly Amount (₹)"
              type="number"
              min="0"
              placeholder="0"
              value={form.monthlyAmount}
              onChange={(e) => setForm({ ...form, monthlyAmount: e.target.value, maturityAmount: '' })}
            />
          )}
          <Input
            id="inv-principal"
            label="Principal (₹)"
            type="number"
            min="0"
            placeholder="0"
            value={form.principal}
            onChange={(e) => setForm({ ...form, principal: e.target.value })}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Input
            id="inv-duration"
            label="Duration (months)"
            type="number"
            min="1"
            placeholder="12"
            value={form.durationMonths}
            onChange={(e) => setForm({ ...form, durationMonths: e.target.value, maturityAmount: '' })}
          />
          <Input
            id="inv-interest"
            label="Interest Rate (% p.a.)"
            type="number"
            min="0"
            step="0.01"
            placeholder="7.5"
            value={form.interestRate}
            onChange={(e) => setForm({ ...form, interestRate: e.target.value, maturityAmount: '' })}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Input
            id="inv-start"
            label="Start Date"
            type="date"
            value={form.startDate}
            onChange={(e) => setForm({ ...form, startDate: e.target.value })}
          />
          <Input
            id="inv-maturity-date"
            label="Maturity Date"
            type="date"
            value={form.maturityDate}
            onChange={(e) => setForm({ ...form, maturityDate: e.target.value })}
          />
        </div>

        <Input
          id="inv-maturity-amount"
          label={
            form.type === 'RD'
              ? 'Maturity Amount (₹) — auto-calculated for RD'
              : 'Maturity Amount (₹)'
          }
          type="number"
          min="0"
          placeholder="0"
          value={form.maturityAmount}
          onChange={(e) => setForm({ ...form, maturityAmount: e.target.value })}
          hint={
            form.type === 'RD'
              ? 'Automatically calculated using RD formula. You can override.'
              : undefined
          }
        />

        <div className="flex gap-3 pt-2">
          <Button variant="ghost" fullWidth onClick={onClose} disabled={loading} type="button">
            Cancel
          </Button>
          <Button type="submit" fullWidth loading={loading} id="inv-submit-btn">
            {isEdit ? 'Update Investment' : 'Add Investment'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
