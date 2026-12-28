'use client';

import { useState } from 'react';
import { Segmented } from '@/components/ui/Choice';
import { AmountInput, Input } from '@/components/ui/Field';
import { FormFooter, MoreDetails, useErrors } from '@/components/ui/form';
import Modal from '@/components/ui/Modal';
import { useFormatINR } from '@/context/HideAmountsContext';
import api from '@/lib/api';
import { parseAmount } from '@/lib/amount';
import { istToday } from '@/lib/dates';
import type { EntryDirection, LedgerEntry, Party } from '@/lib/ledger';
import { notify } from '@/lib/notify';
import { newId, useCreateOnce, useSave } from '@/lib/useSave';

export default function EntryModal({ party, direction: start, onClose, onSaved }: { party: Pick<Party, 'id' | 'name'>; direction: EntryDirection; onClose: () => void; onSaved: () => void }) {
  const formatINR = useFormatINR();
  const [direction, setDirection] = useState(start);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => istToday());
  const [note, setNote] = useState('');
  const { busy, error, save } = useSave();
  const createOnce = useCreateOnce();
  const { errors, check, clear } = useErrors<'amount' | 'date'>();

  const submit = () => {
    const parsed = parseAmount(amount, { such: '5,000' });
    if (!check({ amount: parsed.error, date: date ? undefined : 'Enter a date' })) return;
    const url = `/parties/${party.id}/entries`;
    const body = { amount: parsed.value!, date, direction, note: note.trim() || undefined };
    void save(async () => {
      // An entry cannot be edited, so one saved with the old values is replaced.
      await createOnce<LedgerEntry>(url, body, async (saved) => {
        await api.delete(`${url}/${saved.id}`);
        await api.post(url, { ...body, clientId: newId() });
      });
      notify.success(`${formatINR(body.amount)} ${direction === 'gave' ? 'given to' : 'received from'} ${party.name}`);
      onSaved();
      onClose();
    });
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Add entry"
      onSubmit={submit}
      error={error}
      busy={busy}
      footer={<FormFooter id="entry-submit-btn" label="Save" busy={busy} failed={!!error} />}
    >
      <div className="space-y-3.5">
        <Segmented
          label="Kind of entry"
          options={[
            { value: 'gave', label: 'You gave' },
            { value: 'got', label: 'You got' },
          ]}
          value={direction}
          onChange={setDirection}
        />
        <AmountInput
          id="entry-amount"
          label="Amount"
          large
          data-autofocus
          hint={direction === 'gave' ? 'Goods or money on credit. It adds to what they owe you.' : 'A payment from them. It lowers what they owe you.'}
          value={amount}
          error={errors.amount}
          onValue={(v) => {
            setAmount(v);
            clear('amount');
          }}
        />
        <Input
          id="entry-date"
          label="Date"
          type="date"
          value={date}
          error={errors.date}
          onChange={(e) => {
            setDate(e.target.value);
            clear('date');
          }}
        />
        <MoreDetails>
          <Input id="entry-note" label="Note" optional maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        </MoreDetails>
      </div>
    </Modal>
  );
}
