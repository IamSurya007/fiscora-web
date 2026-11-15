'use client';

import { useState } from 'react';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import toast from 'react-hot-toast';
import { apiError, GSTIN_REGEX, type Party } from '@/lib/ledger';

export default function PartyModal({
  isOpen,
  onClose,
  onSaved,
  party,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  party?: Party | null;
}) {
  // Parent remounts this with a new `key` on open, so initial state is enough.
  const [name, setName] = useState(party?.name ?? '');
  const [phone, setPhone] = useState(party?.phone ?? '');
  const [gstin, setGstin] = useState(party?.gstin ?? '');
  const [saving, setSaving] = useState(false);

  const gstinBad = gstin.trim() !== '' && !GSTIN_REGEX.test(gstin.trim().toUpperCase());

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || gstinBad) return;
    setSaving(true);
    try {
      const body = { name: name.trim(), phone: phone.trim() || null, gstin: gstin.trim().toUpperCase() || null };
      if (party) await api.patch(`/parties/${party.id}`, body);
      else await api.post('/parties', body);
      toast.success(party ? 'Customer updated' : 'Customer added');
      onSaved();
    } catch (err) {
      toast.error(apiError(err, 'Failed to save customer'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={party ? 'Edit customer' : 'Add customer'}>
      <form onSubmit={save} className="space-y-4">
        <Input id="party-name" label="Name" required value={name} onChange={(e) => setName(e.target.value)} />
        <Input
          id="party-phone"
          label="Mobile (for WhatsApp reminders)"
          placeholder="98765 43210"
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <Input
          id="party-gstin"
          label="GSTIN (optional)"
          placeholder="29ABCDE1234F1Z5"
          value={gstin}
          maxLength={15}
          error={gstinBad ? 'Enter a valid 15-character GSTIN' : undefined}
          onChange={(e) => setGstin(e.target.value.toUpperCase())}
        />
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving} disabled={!name.trim() || gstinBad}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}
