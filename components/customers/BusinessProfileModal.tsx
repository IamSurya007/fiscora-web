'use client';

import { useState } from 'react';
import { Input } from '@/components/ui/Field';
import { FormFooter, useErrors } from '@/components/ui/form';
import Modal from '@/components/ui/Modal';
import { Async, RowsSkeleton } from '@/components/ui/States';
import api from '@/lib/api';
import { GSTIN_REGEX, type BusinessProfile } from '@/lib/ledger';
import { notify } from '@/lib/notify';
import { useGet } from '@/lib/useGet';
import { useSave } from '@/lib/useSave';

const fields = ['businessName', 'gstin', 'address', 'phone'] as const;

export default function BusinessProfileModal({ onClose }: { onClose: () => void }) {
  const query = useGet<BusinessProfile>('/business-profile');
  const [typed, setTyped] = useState<Partial<Record<(typeof fields)[number], string>>>({});
  const { busy, error, save } = useSave();
  const { errors, check, clear } = useErrors<'gstin'>();
  const value = (key: (typeof fields)[number]) => typed[key] ?? query.data?.[key] ?? '';
  const set = (key: (typeof fields)[number], text: string) => {
    setTyped((t) => ({ ...t, [key]: text }));
    if (key === 'gstin') clear('gstin');
  };

  const submit = () => {
    // Saving before the profile has loaded would wipe it.
    if (!query.data) return;
    const gstin = value('gstin').trim();
    if (!check({ gstin: !!gstin && !GSTIN_REGEX.test(gstin) && 'Enter a valid 15-character GSTIN' })) return;
    void save(async () => {
      await api.put('/business-profile', Object.fromEntries(fields.map((k) => [k, value(k).trim() || null])));
      notify.success('Business profile saved');
      onClose();
    });
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Business profile"
      onSubmit={submit}
      error={error}
      busy={busy}
      footer={query.data && <FormFooter id="business-profile-save-btn" label="Save" busy={busy} failed={!!error} />}
    >
      <Async query={query} what="your business profile" skeleton={<RowsSkeleton rows={4} />}>
        {() => (
          <div className="space-y-3.5">
            <Input id="biz-name" label="Business name" maxLength={120} value={value('businessName')} onChange={(e) => set('businessName', e.target.value)} />
            <Input
              id="biz-gstin"
              label="Your GSTIN"
              optional
              hint="Leave empty if you are not GST-registered. Only registered sellers can charge GST."
              maxLength={15}
              spellCheck={false}
              autoComplete="off"
              value={value('gstin')}
              error={errors.gstin}
              onChange={(e) => set('gstin', e.target.value.toUpperCase())}
            />
            <Input id="biz-address" label="Address" maxLength={500} value={value('address')} onChange={(e) => set('address', e.target.value)} />
            <Input id="biz-phone" label="Phone" type="tel" value={value('phone')} onChange={(e) => set('phone', e.target.value)} />
          </div>
        )}
      </Async>
    </Modal>
  );
}
