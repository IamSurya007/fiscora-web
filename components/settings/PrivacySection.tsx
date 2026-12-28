'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Button from '@/components/ui/Button';
import { SectionCard } from '@/components/ui/Card';
import { Input } from '@/components/ui/Field';
import Modal, { CancelButton } from '@/components/ui/Modal';
import { useAuth } from '@/context/AuthContext';
import api, { apiMessage } from '@/lib/api';
import { istToday } from '@/lib/dates';
import { notify } from '@/lib/notify';
import { useGet } from '@/lib/useGet';
import { useSave } from '@/lib/useSave';

interface PrivacyContact {
  grievanceOfficer?: { name: string | null; email: string | null };
}

/** DPDP rights: download my data and the grievance contact. */
export default function PrivacySection() {
  const contact = useGet<PrivacyContact>('/privacy/contact');
  const officer = contact.data?.grievanceOfficer;
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await api.get('/users/me/export');
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fiscora-data-${istToday()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify.success('Your data has been downloaded');
    } catch (err) {
      notify.error(apiMessage(err, "Couldn't download your data. Try again."));
    } finally {
      setExporting(false);
    }
  };

  return (
    <SectionCard title="Your data">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
        <div className="min-w-0 flex-1 basis-40">
          <p className="font-medium">Download my data</p>
          <p className="text-caption text-text-secondary">A JSON file with everything Fiscora stores about you.</p>
        </div>
        <Button type="button" variant="secondary" size="sm" onClick={() => void handleExport()} loading={exporting} id="export-data-btn">
          Download
        </Button>
      </div>
      <div className="px-4 pb-4 pt-2">
        <p className="font-medium">Privacy &amp; grievances</p>
        {officer?.email ? (
          <p className="text-caption text-text-secondary wrap-anywhere">
            Grievance officer{officer.name ? `: ${officer.name}` : ''},{' '}
            <a href={`mailto:${officer.email}`} className="text-link underline">
              {officer.email}
            </a>
          </p>
        ) : (
          <p className="text-caption text-text-secondary">{contact.loading ? 'Loading' : 'Grievance contact unavailable right now.'}</p>
        )}
      </div>
    </SectionCard>
  );
}

/** Red text at the end of the page; opens the dialog that asks for the word DELETE. */
export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex justify-center pt-1">
      <Button type="button" variant="danger-text" onClick={() => setOpen(true)} id="delete-account-btn">
        Delete my account
      </Button>
      {open && <DeleteDialog onClose={() => setOpen(false)} />}
    </div>
  );
}

function DeleteDialog({ onClose }: { onClose: () => void }) {
  const { signOut } = useAuth();
  const router = useRouter();
  const [text, setText] = useState('');
  const { busy, error, save } = useSave();

  const submit = () => {
    if (text !== 'DELETE') return;
    void save(async () => {
      await api.delete('/users/me');
      notify.success('Your account has been deleted');
      await signOut();
      router.push('/login');
    }, "Couldn't delete your account. Try again.");
  };

  return (
    <Modal
      isOpen
      size="sm"
      guard={false}
      title="Delete your account?"
      onClose={onClose}
      onSubmit={submit}
      busy={busy}
      error={error}
      footer={
        <>
          <CancelButton disabled={busy} />
          <Button type="submit" variant="danger" loading={busy} disabled={text !== 'DELETE'}>
            Delete permanently
          </Button>
        </>
      }
    >
      <p className="mb-4 text-text-secondary">
        All your accounts, transactions, budgets, loans, investments, categories and chats will be permanently deleted, along with your sign-in. Type{' '}
        <strong className="font-semibold text-navy">DELETE</strong> to confirm.
      </p>
      <Input id="delete-confirm" label="Type DELETE" value={text} onChange={(e) => setText(e.target.value)} placeholder="DELETE" autoComplete="off" />
    </Modal>
  );
}
