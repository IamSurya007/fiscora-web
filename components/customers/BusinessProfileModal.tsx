'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import toast from 'react-hot-toast';
import { apiError, GSTIN_REGEX, type BusinessProfile } from '@/lib/ledger';

export default function BusinessProfileModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [form, setForm] = useState<BusinessProfile>({ businessName: '', gstin: '', address: '', phone: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    api.get<BusinessProfile>('/business-profile')
      .then((r) => setForm({
        businessName: r.data.businessName ?? '',
        gstin: r.data.gstin ?? '',
        address: r.data.address ?? '',
        phone: r.data.phone ?? '',
      }))
      .catch(() => toast.error('Failed to load business profile'));
  }, [isOpen]);

  const gstin = (form.gstin ?? '').trim();
  const gstinBad = gstin !== '' && !GSTIN_REGEX.test(gstin);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (gstinBad) return;
    setSaving(true);
    try {
      await api.put('/business-profile', {
        businessName: form.businessName?.trim() || null,
        gstin: gstin || null,
        address: form.address?.trim() || null,
        phone: form.phone?.trim() || null,
      });
      toast.success('Business profile saved');
      onClose();
    } catch (err) {
      toast.error(apiError(err, 'Failed to save profile'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Business profile">
      <form onSubmit={save} className="space-y-4">
        <Input id="biz-name" label="Business name" value={form.businessName ?? ''} onChange={(e) => setForm({ ...form, businessName: e.target.value })} />
        <Input
          id="biz-gstin"
          label="Your GSTIN"
          hint="Leave empty if you are not GST-registered. Only registered sellers can charge GST."
          maxLength={15}
          value={form.gstin ?? ''}
          error={gstinBad ? 'Enter a valid 15-character GSTIN' : undefined}
          onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
        />
        <Input id="biz-address" label="Address" value={form.address ?? ''} onChange={(e) => setForm({ ...form, address: e.target.value })} />
        <Input id="biz-phone" label="Phone" inputMode="tel" value={form.phone ?? ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving} disabled={gstinBad}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}
