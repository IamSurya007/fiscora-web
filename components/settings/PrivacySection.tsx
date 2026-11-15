'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, Trash2, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';

interface GrievanceContact {
  name: string | null;
  email: string | null;
}

/** DPDP rights: download my data, delete my account, grievance contact. */
export default function PrivacySection() {
  const { signOut } = useAuth();
  const router = useRouter();
  const [contact, setContact] = useState<GrievanceContact | null>(null);
  const [exporting, setExporting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    api
      .get('/privacy/contact')
      .then((res) => setContact(res.data?.grievanceOfficer ?? null))
      .catch(() => setContact(null));
  }, []);

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await api.get('/users/me/export');
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fiscora-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Your data has been downloaded');
    } catch {
      toast.error('Could not download your data. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  const closeConfirm = () => {
    if (deleting) return;
    setConfirmOpen(false);
    setConfirmText('');
  };

  const handleDelete = async () => {
    if (confirmText !== 'DELETE') return;
    setDeleting(true);
    try {
      await api.delete('/users/me');
      toast.success('Your account has been deleted');
      document.cookie = 'fiscora-session=; Max-Age=0; path=/';
      document.cookie = 'spendly-session=; Max-Age=0; path=/';
      await signOut();
      router.push('/login');
    } catch {
      toast.error('Could not delete your account. Please try again.');
      setDeleting(false);
    }
  };

  return (
    <div>
      <h2 className="text-sm font-semibold text-[#7B8399] uppercase tracking-wide mb-3 px-1">
        Privacy
      </h2>
      <div className="card divide-y divide-[#E4E7EF]">
        <div className="p-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#0D1B3E]">Download my data</p>
            <p className="text-xs text-[#7B8399] mt-1">
              A JSON file with everything Fiscora stores about you.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={handleExport} loading={exporting} className="flex-shrink-0">
            <Download size={14} />
            Download
          </Button>
        </div>

        <div className="p-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#C0293E]">Delete my account</p>
            <p className="text-xs text-[#7B8399] mt-1">
              Permanently deletes your account and all your data. This cannot be undone.
            </p>
          </div>
          <Button variant="danger" size="sm" onClick={() => setConfirmOpen(true)} className="flex-shrink-0">
            <Trash2 size={14} />
            Delete
          </Button>
        </div>

        <div className="p-5 flex items-start gap-3">
          <Mail size={18} className="text-[#7B8399] flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-[#0D1B3E]">Privacy &amp; grievances</p>
            {contact?.email ? (
              <p className="text-xs text-[#7B8399] mt-1">
                Grievance officer{contact.name ? `: ${contact.name}` : ''} ·{' '}
                <a href={`mailto:${contact.email}`} className="text-[#3D7FE8] hover:underline">
                  {contact.email}
                </a>
              </p>
            ) : (
              <p className="text-xs text-[#7B8399] mt-1">Grievance contact unavailable right now.</p>
            )}
          </div>
        </div>
      </div>

      <Modal isOpen={confirmOpen} onClose={closeConfirm} title="Delete your account?" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-[#7B8399]">
            All your accounts, transactions, budgets, loans, investments, categories and chats will be
            permanently deleted, along with your sign-in. Type <strong>DELETE</strong> to confirm.
          </p>
          <Input
            id="delete-confirm"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="DELETE"
            autoComplete="off"
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={closeConfirm} disabled={deleting}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={handleDelete}
              loading={deleting}
              disabled={confirmText !== 'DELETE'}
            >
              Delete permanently
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
