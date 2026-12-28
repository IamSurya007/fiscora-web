'use client';

import { useState } from 'react';
import { Input } from '@/components/ui/Field';
import { FormFooter, MoreDetails, useErrors } from '@/components/ui/form';
import Modal from '@/components/ui/Modal';
import api from '@/lib/api';
import { GSTIN_REGEX, mobileNumber, type Party } from '@/lib/ledger';
import { notify } from '@/lib/notify';
import { useCreateOnce, useSave } from '@/lib/useSave';

export default function PartyModal({ party, onClose, onSaved }: { party?: Party; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(party?.name ?? '');
  const [phone, setPhone] = useState(party?.phone ?? '');
  const [gstin, setGstin] = useState(party?.gstin ?? '');
  const { busy, error, save } = useSave();
  const createOnce = useCreateOnce();
  const { errors, check, clear } = useErrors<'name' | 'phone' | 'gstin'>();

  const submit = () => {
    const tax = gstin.trim().toUpperCase();
    const mobile = phone.trim() ? mobileNumber(phone) : null;
    if (
      !check({
        name: !name.trim() && 'Enter a name',
        phone: !!phone.trim() && !mobile && 'Enter a 10-digit mobile number',
        gstin: !!tax && !GSTIN_REGEX.test(tax) && 'Enter a valid 15-character GSTIN',
      })
    ) return;
    const body = { name: name.trim(), phone: mobile, gstin: tax || null };
    void save(async () => {
      if (party) await api.patch(`/parties/${party.id}`, body);
      else await createOnce<Party>('/parties', body, (saved) => api.patch(`/parties/${saved.id}`, body));
      notify.success(party ? 'Customer saved' : `${body.name} added`);
      onSaved();
      onClose();
    });
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={party ? 'Edit customer' : 'Add customer'}
      onSubmit={submit}
      error={error}
      busy={busy}
      footer={<FormFooter id="party-submit-btn" label={party ? 'Save changes' : 'Save'} busy={busy} failed={!!error} />}
    >
      <div className="space-y-3.5">
        <Input
          id="party-name"
          label="Name"
          autoCapitalize="words"
          autoComplete="off"
          maxLength={120}
          value={name}
          error={errors.name}
          onChange={(e) => {
            setName(e.target.value);
            clear('name');
          }}
        />
        <Input
          id="party-phone"
          label="Mobile"
          optional
          hint="For payment reminders on WhatsApp."
          type="tel"
          autoComplete="off"
          value={phone}
          error={errors.phone}
          onChange={(e) => {
            setPhone(e.target.value);
            clear('phone');
          }}
        />
        <MoreDetails open={!!party?.gstin} hasError={!!errors.gstin}>
          <Input
            id="party-gstin"
            label="GSTIN"
            optional
            autoComplete="off"
            spellCheck={false}
            maxLength={15}
            value={gstin}
            error={errors.gstin}
            onChange={(e) => {
              setGstin(e.target.value.toUpperCase());
              clear('gstin');
            }}
          />
        </MoreDetails>
      </div>
    </Modal>
  );
}
