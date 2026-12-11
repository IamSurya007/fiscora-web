'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import PartyModal from '@/components/customers/PartyModal';
import InvoiceModal from '@/components/customers/InvoiceModal';
import StatusPill from '@/components/customers/StatusPill';
import { formatDate } from '@/lib/formatters';
import { useFormatINR } from '@/context/HideAmountsContext';
import { apiError, todayIso, type EntryDirection, type InvoiceSummary, type LedgerEntry, type Party } from '@/lib/ledger';
import { ArrowLeft, MessageCircle, Pencil, Trash2, Plus, Minus, FileText, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';

type PartyDetail = Party & { entries: LedgerEntry[] };

export default function CustomerDetailPage() {
  const formatINR = useFormatINR();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [party, setParty] = useState<PartyDetail | null>(null);
  const [invoices, setInvoices] = useState<InvoiceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [entryDirection, setEntryDirection] = useState<EntryDirection | null>(null);
  const [showEdit, setShowEdit] = useState(false);
  const [showInvoice, setShowInvoice] = useState(false);
  const [reminding, setReminding] = useState(false);

  const fetchAll = useCallback(async () => {
    try {
      const [p, i] = await Promise.all([
        api.get<PartyDetail>(`/parties/${id}`),
        api.get<InvoiceSummary[]>('/invoices', { params: { partyId: id } }),
      ]);
      setParty(p.data);
      setInvoices(i.data ?? []);
    } catch {
      toast.error('Failed to load customer');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const remind = async () => {
    // Open the tab synchronously so popup blockers allow it, then point it at wa.me.
    const win = window.open('', '_blank');
    setReminding(true);
    try {
      const { data } = await api.get<{ url: string }>(`/parties/${id}/reminder`);
      if (win) win.location.href = data.url;
      else window.location.href = data.url;
    } catch (err) {
      win?.close();
      toast.error(apiError(err, 'Could not create reminder'));
    } finally {
      setReminding(false);
    }
  };

  const deleteEntry = async (entry: LedgerEntry) => {
    if (!confirm('Delete this entry?')) return;
    try {
      await api.delete(`/parties/${id}/entries/${entry.id}`);
      toast.success('Entry deleted');
      fetchAll();
    } catch (err) {
      toast.error(apiError(err, 'Failed to delete entry'));
    }
  };

  const deleteParty = async () => {
    if (!confirm('Delete this customer with all entries and invoices?')) return;
    try {
      await api.delete(`/parties/${id}`);
      toast.success('Customer deleted');
      router.push('/customers');
    } catch {
      toast.error('Failed to delete customer');
    }
  };

  const markPaid = async (inv: InvoiceSummary) => {
    try {
      await api.patch(`/invoices/${inv.id}/status`, { status: 'paid' });
      toast.success(`${inv.number} marked paid`);
      fetchAll();
    } catch (err) {
      toast.error(apiError(err, 'Failed to update invoice'));
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-60" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!party) {
    return (
      <div className="card p-10 text-center">
        <p className="text-sm text-[#7B8399] mb-3">Customer not found</p>
        <Link href="/customers" className="text-sm text-[#3D7FE8] font-medium">Back to customers</Link>
      </div>
    );
  }

  const bal = party.balance;

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/customers" className="p-2 rounded-lg hover:bg-white text-[#7B8399]" aria-label="Back">
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-[#0D1B3E]">{party.name}</h1>
            <p className="text-sm text-[#7B8399] mt-1">
              {party.phone ? `+91 ${party.phone}` : 'No phone'}
              {party.gstin && ` · GSTIN ${party.gstin}`}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => setShowEdit(true)}>
            <Pencil size={14} /> Edit
          </Button>
          <Button variant="ghost" size="sm" onClick={deleteParty} aria-label="Delete customer">
            <Trash2 size={14} className="text-[#C0293E]" />
          </Button>
        </div>
      </div>

      <div className="card p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs text-[#7B8399]">{bal > 0 ? 'You will get' : bal < 0 ? 'Advance received (you owe)' : 'All settled'}</p>
          <p className={`text-3xl font-bold ${bal > 0 ? 'text-[#1A7A4A]' : bal < 0 ? 'text-[#C0293E]' : 'text-[#0D1B3E]'}`}>
            {formatINR(Math.abs(bal))}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="danger" onClick={() => setEntryDirection('gave')} id="entry-gave-btn">
            <Minus size={14} /> You gave
          </Button>
          <Button size="sm" className="!bg-[#1A7A4A] hover:!bg-[#15653d]" onClick={() => setEntryDirection('got')} id="entry-got-btn">
            <Plus size={14} /> You got
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={remind}
            loading={reminding}
            disabled={bal <= 0 || !party.phone}
            title={!party.phone ? 'Add a mobile number first' : bal <= 0 ? 'Nothing due' : undefined}
            id="remind-btn"
          >
            <MessageCircle size={14} /> Remind on WhatsApp
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 card p-5">
          <h3 className="text-sm font-semibold text-[#0D1B3E] mb-4">Entries</h3>
          {party.entries.length === 0 ? (
            <p className="text-sm text-[#7B8399] text-center py-10">No entries yet. Record what you gave or got.</p>
          ) : (
            <div className="space-y-2" id="entries-list">
              {party.entries.map((e) => (
                <div key={e.id} className="flex items-center gap-3 p-3 rounded-xl bg-[#F0F2F6] group">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#0D1B3E] truncate">{e.note || (e.direction === 'gave' ? 'Credit given' : 'Payment received')}</p>
                    <p className="text-xs text-[#7B8399]">{formatDate(e.date)}</p>
                  </div>
                  <p className={`text-sm font-bold ${e.direction === 'gave' ? 'text-[#C0293E]' : 'text-[#1A7A4A]'}`}>
                    {e.direction === 'gave' ? 'Gave ' : 'Got '}{formatINR(e.amount)}
                  </p>
                  {e.invoiceId ? (
                    <Link href={`/customers/invoices/${e.invoiceId}`} className="p-1.5 text-[#7B8399] hover:text-[#3D7FE8]" aria-label="Open invoice">
                      <FileText size={14} />
                    </Link>
                  ) : (
                    <button onClick={() => deleteEntry(e)} className="p-1.5 text-[#7B8399] hover:text-[#C0293E]" aria-label="Delete entry">
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-[#0D1B3E]">Invoices</h3>
            <Button size="sm" onClick={() => setShowInvoice(true)} id="new-invoice-btn">
              <Plus size={14} /> New
            </Button>
          </div>
          {invoices.length === 0 ? (
            <p className="text-sm text-[#7B8399] text-center py-8">No invoices yet</p>
          ) : (
            <div className="space-y-2">
              {invoices.map((inv) => (
                <div key={inv.id} className="p-3 rounded-xl bg-[#F0F2F6]">
                  <div className="flex items-center justify-between">
                    <Link href={`/customers/invoices/${inv.id}`} className="text-sm font-semibold text-[#3D7FE8] hover:underline">
                      {inv.number}
                    </Link>
                    <p className="text-sm font-bold text-[#0D1B3E]">{formatINR(inv.total)}</p>
                  </div>
                  <div className="flex items-center justify-between mt-1">
                    <p className="text-xs text-[#7B8399]">{formatDate(inv.date)}</p>
                    {inv.status === 'paid' ? (
                      <StatusPill status="paid" />
                    ) : (
                      <button onClick={() => markPaid(inv)} className="flex items-center gap-1 text-xs font-medium text-[#1A7A4A] hover:underline">
                        <CheckCircle2 size={12} /> Mark paid
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <EntryModal
        key={entryDirection ?? 'closed'}
        partyId={party.id}
        direction={entryDirection}
        onClose={() => setEntryDirection(null)}
        onSaved={() => { setEntryDirection(null); fetchAll(); }}
      />
      <PartyModal
        key={showEdit ? 'edit-open' : 'edit-closed'}
        isOpen={showEdit}
        party={party}
        onClose={() => setShowEdit(false)}
        onSaved={() => { setShowEdit(false); fetchAll(); }}
      />
      <InvoiceModal
        key={showInvoice ? 'inv-open' : 'inv-closed'}
        isOpen={showInvoice}
        party={party}
        onClose={() => setShowInvoice(false)}
        onCreated={(invoiceId) => { setShowInvoice(false); router.push(`/customers/invoices/${invoiceId}`); }}
      />
    </div>
  );
}

function EntryModal({
  partyId,
  direction,
  onClose,
  onSaved,
}: {
  partyId: string;
  direction: EntryDirection | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayIso());
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const value = Number(amount);
  const valid = Number.isFinite(value) && value > 0;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || !direction) return;
    setSaving(true);
    try {
      await api.post(`/parties/${partyId}/entries`, {
        amount: Math.round(value * 100) / 100,
        date,
        direction,
        note: note.trim() || undefined,
      });
      toast.success('Entry added');
      onSaved();
    } catch (err) {
      toast.error(apiError(err, 'Failed to add entry'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={direction !== null}
      onClose={onClose}
      title={direction === 'gave' ? 'You gave (credit / goods)' : 'You got (payment)'}
      size="sm"
    >
      <form onSubmit={save} className="space-y-4">
        <Input id="entry-amount" label="Amount (₹)" type="number" min="0.01" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} />
        <Input id="entry-date" label="Date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        <Input id="entry-note" label="Note" placeholder="e.g. 10 kg rice" value={note} onChange={(e) => setNote(e.target.value)} />
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving} disabled={!valid}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}
