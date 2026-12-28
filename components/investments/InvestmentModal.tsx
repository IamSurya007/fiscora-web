'use client';

import { useState } from 'react';
import { Segmented } from '@/components/ui/Choice';
import { AmountInput, Input, Select } from '@/components/ui/Field';
import { DeleteButton, FormFooter, MoreDetails, Pair, useErrors } from '@/components/ui/form';
import Modal from '@/components/ui/Modal';
import api from '@/lib/api';
import { amountText, parseAmount, parseOptionalAmount } from '@/lib/amount';
import {
  checkInvestment, emptyInvestment, hasCurrentValue, investmentChanges, investmentFormOf, investmentPayload, paidMonthly, rdMaturity,
  type InvestmentErrors, type InvestmentForm,
} from '@/lib/investmentForm';
import { addMonths, investmentTitle, investmentTypes, isFund } from '@/lib/investments';
import { notify } from '@/lib/notify';
import { useCreateOnce, useSave } from '@/lib/useSave';
import type { Investment } from '@/types';

export default function InvestmentModal({
  investment, onClose, onSaved, onDelete,
}: {
  investment: Investment | null;
  onClose: () => void;
  onSaved: () => void;
  onDelete?: () => void;
}) {
  const [initial] = useState<InvestmentForm>(() => (investment ? investmentFormOf(investment) : emptyInvestment()));
  const [form, setForm] = useState(initial);
  const { busy, error, save } = useSave();
  const createOnce = useCreateOnce();
  const { errors, check, clear } = useErrors<keyof InvestmentErrors>();
  const fund = isFund(form.type);
  const rd = form.type === 'RD';

  const set = (change: Partial<InvestmentForm>) => {
    setForm((f) => {
      const next = { ...f, ...change };
      // An RD's amount at the end follows the other fields until it is typed in.
      const inputs = ['amount', 'months', 'rate', 'type', 'monthly'].some((k) => k in change);
      if (inputs && next.monthly && f.maturity === initial.maturity) next.maturity = '';
      return next;
    });
    clear(...(Object.keys(change) as (keyof InvestmentErrors)[]));
  };

  const submit = () => {
    if (!check(checkInvestment(form))) return;
    void save(async () => {
      const payload = investmentPayload(form);
      if (investment) {
        const change = investmentChanges(initial, form);
        if (Object.keys(change).length) await api.patch(`/investments/${investment.id}`, change);
        notify.success('Investment saved');
      } else {
        const { currentValue, ...rest } = payload;
        const body = { ...rest, ...(currentValue !== null && { currentValue }) };
        await createOnce<Investment>('/investments', body, (saved) => api.patch(`/investments/${saved.id}`, payload));
        notify.success(`${payload.name} added`);
      }
      onSaved();
      onClose();
    });
  };

  const months = Number(form.months);
  const plannedEnd = form.start && Number.isInteger(months) && months > 0 && months <= 600 ? addMonths(form.start, months) : '';
  const expected = rd && form.monthly ? rdMaturity(form) : undefined;
  const type = investmentTypes.some((t) => t.value === form.type) ? investmentTypes : [...investmentTypes, { value: form.type, label: form.type }];
  const rateField = (
    <Input
      id="inv-rate"
      label={fund ? 'Expected rate, % a year' : 'Interest, % a year'}
      optional
      hint={rd ? '7% if left empty.' : fund && form.monthly ? 'Only for an estimate at the end.' : undefined}
      inputMode="decimal"
      value={form.rate}
      error={errors.rate}
      onChange={(e) => set({ rate: e.target.value })}
    />
  );

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={investment ? 'Edit investment' : 'Add investment'}
      onSubmit={submit}
      error={error}
      busy={busy}
      dirty={JSON.stringify(form) !== JSON.stringify(initial)}
      footer={<FormFooter id="investment-submit-btn" label={investment ? 'Save changes' : 'Save'} busy={busy} failed={!!error} />}
    >
      <div className="space-y-3.5">
        <Select
          id="inv-type"
          label="Type"
          options={type}
          value={form.type}
          onChange={(e) => {
            const next = e.target.value;
            set({ type: next, monthly: next === 'MF' ? form.monthly : paidMonthly(next) });
          }}
        />
        {form.type === 'MF' && (
          <Segmented
            label="How you pay"
            options={[
              { value: 'monthly', label: 'Monthly' },
              { value: 'once', label: 'One-time' },
            ]}
            value={form.monthly ? 'monthly' : 'once'}
            onChange={(v) => set({ monthly: v === 'monthly' })}
          />
        )}
        <AmountInput
          id="inv-amount"
          label={form.monthly ? 'Amount each month' : 'Amount'}
          large
          data-autofocus
          value={form.amount}
          error={errors.amount}
          onValue={(amount) => set({ amount })}
        />
        <Input id="inv-name" label="Name" autoCapitalize="words" autoComplete="off" value={form.name} error={errors.name} onChange={(e) => set({ name: e.target.value })} />
        <Pair>
          <Input id="inv-duration" label="Months" inputMode="numeric" value={form.months} error={errors.months} onChange={(e) => set({ months: e.target.value })} />
          <Input id="inv-start" label="Start date" type="date" value={form.start} error={errors.start} onChange={(e) => set({ start: e.target.value })} />
        </Pair>
        {form.monthly ? (
          rateField
        ) : (
          <AmountInput id="inv-maturity-amount" label="Maturity amount" optional value={form.maturity} error={errors.maturity} onValue={(maturity) => set({ maturity })} />
        )}
        {hasCurrentValue(form.type) && (
          <AmountInput
            id="inv-current-value"
            label="Current value"
            optional
            hint="What it is worth today, from a statement or app."
            value={form.value}
            error={errors.value}
            onValue={(value) => set({ value })}
          />
        )}

        <MoreDetails
          open={!!investment && (!!form.institution || !!form.end || (rd && !!form.maturity))}
          hasError={!!(errors.end || (form.monthly ? errors.maturity : errors.rate))}
        >
          <Input id="inv-institution" label="Bank or provider" optional value={form.institution} onChange={(e) => set({ institution: e.target.value })} />
          <Input
            id="inv-maturity-date"
            label="Maturity date"
            type="date"
            hint={!form.end && plannedEnd ? 'From the start date and months.' : undefined}
            value={form.end || plannedEnd}
            error={errors.end}
            onChange={(e) => set({ end: e.target.value === plannedEnd ? '' : e.target.value })}
          />
          {form.monthly && !fund && (
            <AmountInput
              id="inv-maturity-amount"
              label="Maturity amount"
              optional
              hint="If your bank gave you an exact amount."
              placeholder={expected ? amountText(expected) : ''}
              value={form.maturity}
              error={errors.maturity}
              onValue={(maturity) => set({ maturity })}
            />
          )}
          {!form.monthly && rateField}
        </MoreDetails>

        {investment && onDelete && (
          <DeleteButton disabled={busy} onClick={onDelete}>
            Delete investment
          </DeleteButton>
        )}
      </div>
    </Modal>
  );
}

/** One field: what the investment is worth now. */
export function ValueModal({ investment, onClose, onSaved }: { investment: Investment; onClose: () => void; onSaved: () => void }) {
  const has = typeof investment.currentValue === 'number';
  const [initial] = useState(() => amountText(investment.currentValue));
  const [value, setValue] = useState(initial);
  const { busy, error, save } = useSave();
  const { errors, check, clear } = useErrors<'value'>();

  const submit = () => {
    // Leaving it empty is how a value is taken away again.
    const parsed = has ? parseOptionalAmount(value) : parseAmount(value, { allowZero: true, such: '2,26,400' });
    if (!check({ value: parsed.error })) return;
    void save(async () => {
      if (value !== initial) await api.patch(`/investments/${investment.id}`, { currentValue: parsed.value ?? null });
      notify.success(parsed.value === undefined ? 'Current value removed' : 'Current value saved');
      onSaved();
      onClose();
    });
  };

  return (
    <Modal
      isOpen
      size="sm"
      onClose={onClose}
      title={has ? 'Update value' : 'Add value'}
      onSubmit={submit}
      error={error}
      busy={busy}
      dirty={value !== initial}
      footer={<FormFooter id="investment-value-btn" label="Save" busy={busy} failed={!!error} />}
    >
      <p className="mb-3 text-text-secondary wrap-anywhere">{investmentTitle(investment)}</p>
      <AmountInput
        id="inv-value-only"
        label="Current value"
        large
        data-autofocus
        hint={has ? 'Leave it empty to remove the value.' : 'What it is worth today, from a statement or app.'}
        value={value}
        error={errors.value}
        onValue={(v) => {
          setValue(v);
          clear('value');
        }}
      />
    </Modal>
  );
}
