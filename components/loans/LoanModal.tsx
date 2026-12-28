'use client';

import { useState } from 'react';
import Amount from '@/components/ui/Amount';
import { Segmented } from '@/components/ui/Choice';
import { AmountInput, Input, Switch } from '@/components/ui/Field';
import { DeleteButton, FormFooter, MoreDetails, Pair, useErrors } from '@/components/ui/form';
import Modal from '@/components/ui/Modal';
import api from '@/lib/api';
import { amountText, parseAmount } from '@/lib/amount';
import { istDate } from '@/lib/dates';
import { checkLoan, emptyLoan, loanChanges, loanFormOf, loanPlan, loanPayload, NEVER_ENDS, type LoanErrors, type LoanForm } from '@/lib/loanForm';
import { notify } from '@/lib/notify';
import { useCreateOnce, useSave } from '@/lib/useSave';
import type { Loan } from '@/types';

export default function LoanModal({ loan, onClose, onSaved, onDelete }: { loan: Loan | null; onClose: () => void; onSaved: () => void; onDelete?: () => void }) {
  const [initial] = useState<LoanForm>(() => (loan ? loanFormOf(loan) : emptyLoan()));
  const [form, setForm] = useState(initial);
  const { busy, error, save } = useSave();
  const createOnce = useCreateOnce();
  const { errors, check, clear } = useErrors<keyof LoanErrors>();
  const plan = loanPlan(form);

  const set = <K extends keyof LoanForm>(key: K, value: LoanForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    // The interest check depends on all four of these.
    if (['amount', 'rate', 'months', 'emi'].includes(key)) clear('emi');
    clear(key as keyof LoanErrors);
  };

  const submit = () => {
    if (!check(checkLoan(form))) return;
    void save(async () => {
      const payload = loanPayload(form);
      if (loan) {
        const change = loanChanges(initial, form);
        if (Object.keys(change).length) await api.patch(`/loans/${loan.id}`, change);
        notify.success('Loan saved');
      } else {
        await createOnce<Loan>('/loans', payload, (saved) => api.patch(`/loans/${saved.id}`, payload));
        notify.success(`${payload.name} added`);
      }
      onSaved();
      onClose();
    });
  };

  const typed = parseAmount(form.amount).value;

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={loan ? 'Edit loan' : 'Add loan'}
      onSubmit={submit}
      error={error}
      busy={busy}
      dirty={JSON.stringify(form) !== JSON.stringify(initial)}
      footer={<FormFooter id="loan-submit-btn" label={loan ? 'Save changes' : 'Save'} busy={busy} failed={!!error} />}
    >
      <div className="space-y-3.5">
        <Segmented
          label="Kind of loan"
          options={[
            { value: 'TAKEN', label: 'I owe' },
            { value: 'GIVEN', label: 'Owed to me' },
          ]}
          value={form.type}
          onChange={(type) => set('type', type)}
        />
        <AmountInput id="loan-principal" label="Amount" large data-autofocus value={form.amount} error={errors.amount} onValue={(v) => set('amount', v)} />
        <Input
          id="loan-name"
          label={form.type === 'GIVEN' ? 'Person' : 'Person or lender'}
          autoCapitalize="words"
          autoComplete="off"
          value={form.name}
          error={errors.name}
          onChange={(e) => set('name', e.target.value)}
        />
        <Switch id="loan-is-emi" label="Repaid in monthly EMIs" checked={form.isEmi} onChange={(on) => set('isEmi', on)} />

        {form.isEmi ? (
          <>
            <Pair>
              <Input id="loan-interest-rate" label="Interest, % a year" inputMode="decimal" value={form.rate} error={errors.rate} onChange={(e) => set('rate', e.target.value)} />
              <Input id="loan-tenure" label="Months" inputMode="numeric" value={form.months} error={errors.months} onChange={(e) => set('months', e.target.value)} />
            </Pair>
            <Pair>
              <Input id="loan-emi-start" label="First EMI" type="date" value={form.emiStart} error={errors.emiStart} onChange={(e) => set('emiStart', e.target.value)} />
              <AmountInput
                id="loan-emi-amount"
                label="EMI"
                optional
                placeholder={plan?.computed ? amountText(plan.computed) : ''}
                value={form.emi}
                error={errors.emi}
                onValue={(v) => set('emi', v)}
              />
            </Pair>
            {plan?.neverEnds && !errors.emi && <p className="text-caption text-expense-red">{NEVER_ENDS}</p>}
            {plan && !plan.neverEnds && (
              <div role="status" aria-label="What this loan costs" className="rounded-field bg-input-fill px-3 py-2">
                <dl>
                  {[
                    { label: form.type === 'GIVEN' ? 'You will receive' : 'You will repay', value: <Amount value={plan.total} className="font-medium" /> },
                    { label: 'Of which interest', value: <Amount value={plan.interest} /> },
                    { label: 'Last EMI', value: plan.last },
                  ].map((r) => (
                    <div key={r.label} className="flex flex-wrap justify-between gap-x-3 py-1">
                      <dt className="text-text-secondary">{r.label}</dt>
                      <dd>{r.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </>
        ) : (
          <Pair>
            <Input id="loan-interest-rate" label="Interest, % a year" inputMode="decimal" value={form.rate} error={errors.rate} onChange={(e) => set('rate', e.target.value)} />
            <Input id="loan-repayment-date" label="Repayment date" optional type="date" value={form.due} onChange={(e) => set('due', e.target.value)} />
          </Pair>
        )}

        <MoreDetails
          open={!!loan && (!!form.notes || (!form.isEmi && !!form.total))}
          hasError={!!(errors.start || errors.emiDay || errors.total)}
        >
          <Pair>
            <Input id="loan-start" label="Start date" type="date" max={istDate(new Date())} value={form.start} error={errors.start} onChange={(e) => set('start', e.target.value)} />
            {form.isEmi && (
              <Input
                id="loan-emi-day"
                label="EMI day of month"
                optional
                inputMode="numeric"
                placeholder={form.emiStart ? String(Number(form.emiStart.slice(8))) : ''}
                value={form.emiDay}
                error={errors.emiDay}
                onChange={(e) => set('emiDay', e.target.value)}
              />
            )}
          </Pair>
          {!form.isEmi && (
            <AmountInput
              id="loan-total"
              label="Total with interest"
              optional
              hint={typed ? 'If you agreed on a fixed amount. It is used instead of the rate.' : undefined}
              value={form.total}
              error={errors.total}
              onValue={(v) => set('total', v)}
            />
          )}
          <Input id="loan-notes" label="Note" optional value={form.notes} onChange={(e) => set('notes', e.target.value)} />
        </MoreDetails>

        {loan && onDelete && (
          <DeleteButton disabled={busy} onClick={onDelete}>
            Delete loan
          </DeleteButton>
        )}
      </div>
    </Modal>
  );
}
