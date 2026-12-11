'use client';

import { useEffect, useMemo, useState } from 'react';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import { useFormatINR } from '@/context/HideAmountsContext';
import {
  apiError,
  computeInvoiceTotals,
  GST_RATES,
  STATE_CODES,
  todayIso,
  type BusinessProfile,
  type Party,
} from '@/lib/ledger';
import { Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

interface Row {
  description: string;
  hsnSac: string;
  qty: string;
  rate: string;
  gstRate: string;
}

const emptyRow = (): Row => ({ description: '', hsnSac: '', qty: '1', rate: '', gstRate: '0' });

export default function InvoiceModal({
  isOpen,
  party,
  onClose,
  onCreated,
}: {
  isOpen: boolean;
  party: Pick<Party, 'id' | 'name' | 'gstin'>;
  onClose: () => void;
  onCreated: (invoiceId: string) => void;
}) {
  const formatINR = useFormatINR();
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [rows, setRows] = useState<Row[]>([emptyRow()]);
  const [date, setDate] = useState(todayIso());
  const [dueDate, setDueDate] = useState('');
  const [placeOfSupply, setPlaceOfSupply] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Parent remounts this with a new `key` on open, so form state starts fresh.
  useEffect(() => {
    if (!isOpen) return;
    api.get<BusinessProfile>('/business-profile')
      .then((r) => setProfile(r.data))
      .catch(() => setProfile(null));
  }, [isOpen]);

  const gst = !!profile?.gstin;

  const items = useMemo(
    () =>
      rows
        .filter((r) => r.description.trim() && Number(r.qty) > 0 && r.rate !== '')
        .map((r) => ({
          description: r.description.trim(),
          ...(gst && r.hsnSac.trim() ? { hsnSac: r.hsnSac.trim() } : {}),
          qty: Number(r.qty),
          rate: Number(r.rate),
          ...(gst ? { gstRate: Number(r.gstRate) } : {}),
        })),
    [rows, gst],
  );

  const totals = computeInvoiceTotals(items, profile?.gstin, party.gstin, gst ? placeOfSupply || null : null);

  const update = (i: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!items.length || totals.total <= 0) return;
    setSaving(true);
    try {
      const { data } = await api.post<{ id: string }>('/invoices', {
        partyId: party.id,
        date,
        dueDate: dueDate || undefined,
        items,
        placeOfSupply: gst && placeOfSupply ? placeOfSupply : undefined,
        status: 'sent',
        notes: notes.trim() || undefined,
      });
      toast.success('Invoice created');
      onCreated(data.id);
    } catch (err) {
      toast.error(apiError(err, 'Failed to create invoice'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`New ${gst ? 'tax invoice' : 'invoice'} for ${party.name}`} size="xl">
      <form onSubmit={save} className="space-y-4">
        {!gst && (
          <p className="text-xs text-[#7B8399] bg-[#F0F2F6] rounded-lg p-3">
            No GSTIN in your business profile, so this is a plain invoice without GST. Unregistered sellers can&apos;t charge GST.
          </p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input id="inv-date" label="Invoice date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
          <Input id="inv-due" label="Due date" type="date" value={dueDate} min={date} onChange={(e) => setDueDate(e.target.value)} />
          {gst && (
            <div>
              <label htmlFor="inv-pos" className="block text-xs font-medium text-[#7B8399] mb-1.5">Place of supply</label>
              <select id="inv-pos" className="input-base" value={placeOfSupply} onChange={(e) => setPlaceOfSupply(e.target.value)}>
                <option value="">From customer GSTIN / same state</option>
                {Object.entries(STATE_CODES).map(([code, name]) => (
                  <option key={code} value={code}>{code} - {name}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-[#7B8399]">Items</p>
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-12 gap-2 items-end">
              <div className={gst ? 'col-span-12 sm:col-span-4' : 'col-span-12 sm:col-span-6'}>
                <Input id={`item-desc-${i}`} placeholder="Description" value={r.description} onChange={(e) => update(i, { description: e.target.value })} />
              </div>
              {gst && (
                <div className="col-span-4 sm:col-span-2">
                  <Input id={`item-hsn-${i}`} placeholder="HSN/SAC" inputMode="numeric" maxLength={8} value={r.hsnSac} onChange={(e) => update(i, { hsnSac: e.target.value.replace(/\D/g, '') })} />
                </div>
              )}
              <div className="col-span-3 sm:col-span-2">
                <Input id={`item-qty-${i}`} type="number" min="0.001" step="0.001" placeholder="Qty" value={r.qty} onChange={(e) => update(i, { qty: e.target.value })} />
              </div>
              <div className={gst ? 'col-span-5 sm:col-span-2' : 'col-span-7 sm:col-span-3'}>
                <Input id={`item-rate-${i}`} type="number" min="0" step="0.01" placeholder="Rate (₹)" value={r.rate} onChange={(e) => update(i, { rate: e.target.value })} />
              </div>
              {gst && (
                <div className="col-span-10 sm:col-span-1">
                  <select aria-label="GST rate" className="input-base" value={r.gstRate} onChange={(e) => update(i, { gstRate: e.target.value })}>
                    {GST_RATES.map((g) => <option key={g} value={g}>{g}%</option>)}
                  </select>
                </div>
              )}
              <div className="col-span-2 sm:col-span-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((_, idx) => idx !== i) : rs))}
                  className="p-2 text-[#7B8399] hover:text-[#C0293E]"
                  aria-label="Remove item"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
          <Button type="button" variant="ghost" size="sm" onClick={() => setRows((rs) => [...rs, emptyRow()])}>
            <Plus size={14} /> Add item
          </Button>
        </div>

        <Input id="inv-notes" label="Notes" placeholder="Payment terms, bank / UPI details" value={notes} onChange={(e) => setNotes(e.target.value)} />

        <div className="bg-[#F0F2F6] rounded-xl p-4 text-sm space-y-1">
          <div className="flex justify-between"><span className="text-[#7B8399]">{gst ? 'Taxable value' : 'Subtotal'}</span><span>{formatINR(totals.subtotal)}</span></div>
          {gst && (totals.interState ? (
            <div className="flex justify-between"><span className="text-[#7B8399]">IGST</span><span>{formatINR(totals.igst)}</span></div>
          ) : (
            <>
              <div className="flex justify-between"><span className="text-[#7B8399]">CGST</span><span>{formatINR(totals.cgst)}</span></div>
              <div className="flex justify-between"><span className="text-[#7B8399]">SGST</span><span>{formatINR(totals.sgst)}</span></div>
            </>
          ))}
          <div className="flex justify-between font-bold text-[#0D1B3E] pt-1 border-t border-[#E4E7EF]"><span>Total</span><span>{formatINR(totals.total)}</span></div>
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving} disabled={!items.length || totals.total <= 0}>Create invoice</Button>
        </div>
      </form>
    </Modal>
  );
}
