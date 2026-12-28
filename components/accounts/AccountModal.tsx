'use client';

import clsx from 'clsx';
import { useState } from 'react';
import { onRadioKeys } from '@/components/ui/Choice';
import { AmountInput, Input, Select } from '@/components/ui/Field';
import { FormFooter, MoreDetails, Pair, useErrors } from '@/components/ui/form';
import Modal from '@/components/ui/Modal';
import {
  accountChanges, accountColor, accountColors, accountPayload, accountTypes, checkAccount, startAccount, type AccountForm,
} from '@/lib/accounts';
import api from '@/lib/api';
import { notify } from '@/lib/notify';
import { useCreateOnce, useSave } from '@/lib/useSave';
import type { Account } from '@/types';

const uses = [
  { value: 'personal', label: 'Personal' },
  { value: 'business', label: 'Business' },
  { value: 'mixed', label: 'Personal and business' },
];

export default function AccountModal({ account, accounts, onClose, onSaved }: { account: Account | null; accounts: Account[]; onClose: () => void; onSaved: () => void }) {
  const [initial] = useState(() => startAccount(account, accounts));
  const [form, setForm] = useState(initial);
  const { busy, error, save } = useSave();
  const createOnce = useCreateOnce();
  const { errors, check, clear } = useErrors<'name' | 'balance' | 'limit' | 'dueDay' | 'last4'>();
  const card = form.type === 'credit_card';

  const set = <K extends keyof AccountForm>(key: K, value: AccountForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    clear(key as 'name');
  };

  const submit = () => {
    if (!check(checkAccount(form, account ? initial : undefined))) return;
    void save(async () => {
      const payload = accountPayload(form);
      if (account) {
        const change = accountChanges(initial, form);
        if (Object.keys(change).length) await api.patch(`/accounts/${account.id}`, change);
        notify.success('Account saved');
      } else {
        const { dueDay, ...rest } = payload;
        await createOnce<Account>('/accounts', { ...rest, ...(dueDay && { dueDay }) }, (saved) => api.patch(`/accounts/${saved.id}`, payload));
        notify.success(`${payload.name} added`);
      }
      onSaved();
      onClose();
    });
  };

  const palette = accountColors.some((c) => c.value === form.color) ? accountColors : [{ name: 'Current colour', value: form.color }, ...accountColors];

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={account ? 'Edit account' : 'Add account'}
      onSubmit={submit}
      error={error}
      busy={busy}
      dirty={JSON.stringify(form) !== JSON.stringify(initial)}
      footer={<FormFooter id="account-submit-btn" label={account ? 'Save changes' : 'Save'} busy={busy} failed={!!error} />}
    >
      <div className="space-y-3.5">
        <Select id="account-type" label="Type" options={accountTypes} value={form.type} onChange={(e) => set('type', e.target.value as Account['type'])} />
        <Input
          id="account-name"
          label="Name"
          data-autofocus
          autoComplete="off"
          autoCapitalize="words"
          maxLength={100}
          value={form.name}
          error={errors.name}
          onChange={(e) => set('name', e.target.value)}
        />
        <AmountInput
          id="account-balance"
          label={card ? 'Amount owed' : 'Balance'}
          hint={account ? 'Changing this sets it to the new amount. Your transactions stay as they are.' : undefined}
          value={form.balance}
          error={errors.balance}
          onValue={(v) => set('balance', v)}
        />
        {card && (
          <Pair>
            <AmountInput id="account-limit" label="Credit limit" optional value={form.limit} error={errors.limit} onValue={(v) => set('limit', v)} />
            <Input
              id="account-due-day"
              label="Payment due day"
              optional
              inputMode="numeric"
              placeholder="1 to 31"
              value={form.dueDay}
              error={errors.dueDay}
              onChange={(e) => set('dueDay', e.target.value)}
            />
          </Pair>
        )}
        <MoreDetails open={!!account} hasError={!!errors.last4}>
          <Pair>
            <Input
              id="account-last4"
              label="Last 4 digits"
              optional
              inputMode="numeric"
              maxLength={Math.max(4, initial.last4.length)}
              value={form.last4}
              error={errors.last4}
              onChange={(e) => set('last4', e.target.value)}
            />
            <Select id="account-ownership" label="Used for" options={uses} value={form.ownership} onChange={(e) => set('ownership', e.target.value as AccountForm['ownership'])} />
          </Pair>
          <div>
            <p id="account-color-label" className="mb-1.5 text-meta font-medium text-text-secondary">Colour</p>
            <div
              role="radiogroup"
              aria-labelledby="account-color-label"
              onKeyDown={(e) => onRadioKeys(e, palette.map((c) => c.value), form.color, (v) => set('color', v))}
              className="flex flex-wrap gap-2 pointer-coarse:gap-3"
            >
              {palette.map((c) => {
                const on = form.color === c.value;
                return (
                  <button
                    key={c.value}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={c.name}
                    title={c.name}
                    tabIndex={on ? 0 : -1}
                    onClick={() => set('color', c.value)}
                    className={clsx('tap size-8 rounded-full border-3 border-card', on && 'outline-2 outline-navy')}
                    style={{ backgroundColor: accountColor(c.value) }}
                  />
                );
              })}
            </div>
          </div>
        </MoreDetails>
      </div>
    </Modal>
  );
}
