'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import Amount from '@/components/ui/Amount';
import Button, { IconButton } from '@/components/ui/Button';
import { AmountInput, Input, Select } from '@/components/ui/Field';
import { FormFooter, Pair, useErrors } from '@/components/ui/form';
import Modal from '@/components/ui/Modal';
import { Async, RowsSkeleton } from '@/components/ui/States';
import api from '@/lib/api';
import { parseAmount, parseNumber } from '@/lib/amount';
import { istToday } from '@/lib/dates';
import { computeInvoiceTotals, GST_RATES, STATE_CODES, type BusinessProfile, type InvoiceItem, type Party } from '@/lib/ledger';
import { notify } from '@/lib/notify';
import { useGet } from '@/lib/useGet';
import { newId, useCreateOnce, useSave } from '@/lib/useSave';

interface Line {
  id: number;
  description: string;
  hsnSac: string;
  qty: string;
  rate: string;
  gstRate: string;
}

let nextLine = 1;
const emptyLine = (): Line => ({ id: nextLine++, description: '', hsnSac: '', qty: '1', rate: '', gstRate: '0' });
const isBlank = (l: Line) => !l.description.trim() && !l.rate.trim() && !l.hsnSac.trim();
const qtyOf = (text: string) => {
  const n = parseNumber(text);
  return n !== undefined && n >= 0.001 && n <= 1e6 && /^\d*\.?\d{0,3}$/.test(text.replace(/,/g, '').trim()) ? n : undefined;
};

export default function InvoiceModal({ party, onClose, onCreated }: { party: Pick<Party, 'id' | 'name' | 'gstin'>; onClose: () => void; onCreated: (invoiceId: string) => void }) {
  const profile = useGet<BusinessProfile>('/business-profile');
  const [lines, setLines] = useState<Line[]>(() => [emptyLine()]);
  const [date, setDate] = useState(() => istToday());
  const [dueDate, setDueDate] = useState('');
  const [placeOfSupply, setPlaceOfSupply] = useState('');
  const [notes, setNotes] = useState('');
  const { busy, error, save } = useSave();
  const createOnce = useCreateOnce();
  const { errors, check, clear } = useErrors<string>();
  const gst = !!profile.data?.gstin;

  const itemOf = (l: Line): InvoiceItem => ({
    description: l.description.trim(),
    ...(gst && l.hsnSac.trim() && { hsnSac: l.hsnSac.trim() }),
    qty: qtyOf(l.qty) ?? 0,
    rate: parseAmount(l.rate, { allowZero: true }).value ?? 0,
    ...(gst && { gstRate: Number(l.gstRate) }),
  });
  const filled = lines.filter((l) => !isBlank(l));
  const totals = computeInvoiceTotals(filled.map(itemOf), profile.data?.gstin, party.gstin, gst ? placeOfSupply || null : null);

  const update = (id: number, change: Partial<Line>) => {
    setLines((all) => all.map((l) => (l.id === id ? { ...l, ...change } : l)));
    clear(...Object.keys(change).map((k) => `${id}-${k}`));
  };

  const submit = () => {
    // Whether GST applies is only known once the profile is here.
    if (!profile.data) return;
    const used = filled.length ? filled : lines.slice(0, 1);
    const problems: Record<string, string | undefined | false> = {
      date: !date && 'Enter a date',
      dueDate: !!dueDate && !!date && dueDate < date && 'Enter a date after the invoice date',
    };
    for (const l of used) {
      problems[`${l.id}-description`] = !l.description.trim() && 'Enter what was sold';
      problems[`${l.id}-hsnSac`] = gst && !!l.hsnSac.trim() && !/^\d{4,8}$/.test(l.hsnSac.trim()) && 'Enter 4 to 8 digits';
      problems[`${l.id}-qty`] = qtyOf(l.qty) === undefined && 'Enter a quantity';
      problems[`${l.id}-rate`] = parseAmount(l.rate, { allowZero: true, such: '1,250' }).error;
    }
    if (!Object.values(problems).some(Boolean) && totals.total <= 0) problems[`${used[0].id}-rate`] = 'The total must be above 0';
    if (!check(problems)) return;
    const body = {
      partyId: party.id,
      date,
      dueDate: dueDate || undefined,
      items: used.map(itemOf),
      placeOfSupply: gst && placeOfSupply ? placeOfSupply : undefined,
      status: 'sent',
      notes: notes.trim() || undefined,
    };
    void save(async () => {
      let id = '';
      const first = await createOnce<{ id: string }>('/invoices', body, async (saved) => {
        // An invoice cannot be edited, so one saved with the old values is replaced.
        await api.delete(`/invoices/${saved.id}`);
        id = (await api.post<{ id: string }>('/invoices', { ...body, clientId: newId() })).data.id;
      });
      notify.success('Invoice created');
      onCreated(id || first.id);
    });
  };

  return (
    <Modal
      isOpen
      size="xl"
      onClose={onClose}
      title={`New ${gst ? 'tax invoice' : 'invoice'} for ${party.name}`}
      onSubmit={submit}
      error={error}
      busy={busy}
      dirty={lines.length > 1}
      footer={
        profile.data && (
          <div className="flex w-full flex-wrap items-center justify-end gap-x-4 gap-y-3">
            <div role="status" aria-label="Totals" className="flex-1">
              <dl className="flex flex-wrap items-end gap-x-4 gap-y-1">
                {gst &&
                  [
                    { label: 'Taxable', value: totals.subtotal },
                    ...(totals.interState ? [{ label: 'IGST', value: totals.igst }] : [{ label: 'CGST', value: totals.cgst }, { label: 'SGST', value: totals.sgst }]),
                  ].map((t) => (
                    <div key={t.label}>
                      <dt className="text-caption text-text-secondary">{t.label}</dt>
                      <dd><Amount value={t.value} /></dd>
                    </div>
                  ))}
                <div>
                  <dt className="text-caption text-text-secondary">Total</dt>
                  <dd className="text-stat"><Amount value={totals.total} /></dd>
                </div>
              </dl>
            </div>
            <div className="flex gap-2">
              <FormFooter id="invoice-submit-btn" label="Create invoice" busy={busy} failed={!!error} />
            </div>
          </div>
        )
      }
    >
      <Async query={profile} what="your business profile" skeleton={<RowsSkeleton rows={4} />}>
        {() => (
          <div className="space-y-3.5">
            {!gst && (
              <p className="rounded-field bg-input-fill px-3 py-2 text-meta text-text-secondary">
                No GSTIN in your business profile, so this is a plain invoice without GST. Unregistered sellers can&apos;t charge GST.
              </p>
            )}
            <Pair>
              <Input id="inv-date" label="Invoice date" type="date" value={date} error={errors.date} onChange={(e) => { setDate(e.target.value); clear('date', 'dueDate'); }} />
              <Input id="inv-due" label="Due date" optional type="date" min={date} value={dueDate} error={errors.dueDate} onChange={(e) => { setDueDate(e.target.value); clear('dueDate'); }} />
            </Pair>
            {gst && (
              <Select
                id="inv-pos"
                label="Place of supply"
                options={[{ value: '', label: 'From customer GSTIN / same state' }, ...Object.entries(STATE_CODES).sort().map(([code, name]) => ({ value: code, label: `${code} - ${name}` }))]}
                value={placeOfSupply}
                onChange={(e) => setPlaceOfSupply(e.target.value)}
              />
            )}
            <h3 className="font-medium">Items</h3>
            <ul className="space-y-3">
              {lines.map((l, i) => (
                <li key={l.id} className="space-y-3 border-t border-border-light pt-3">
                  <div className="flex items-start gap-2">
                    <Input
                      id={`item-desc-${i}`}
                      className="flex-1"
                      label={lines.length > 1 ? `Description, item ${i + 1}` : 'Description'}
                      maxLength={200}
                      value={l.description}
                      error={errors[`${l.id}-description`]}
                      onChange={(e) => update(l.id, { description: e.target.value })}
                    />
                    {lines.length > 1 && (
                      <IconButton label={`Remove item ${i + 1}`} className="mt-7" onClick={() => setLines((all) => all.filter((x) => x.id !== l.id))}>
                        <Trash2 size={16} aria-hidden />
                      </IconButton>
                    )}
                  </div>
                  <div className={`grid grid-cols-2 gap-3 ${gst ? 'md:grid-cols-4' : ''}`}>
                    <Input id={`item-qty-${i}`} label="Quantity" inputMode="decimal" value={l.qty} error={errors[`${l.id}-qty`]} onChange={(e) => update(l.id, { qty: e.target.value })} />
                    <AmountInput id={`item-rate-${i}`} label="Rate" value={l.rate} error={errors[`${l.id}-rate`]} onValue={(rate) => update(l.id, { rate })} />
                    {gst && (
                      <>
                        <Select
                          id={`item-gst-${i}`}
                          label="GST rate"
                          options={GST_RATES.map((g) => ({ value: String(g), label: `${g}%` }))}
                          value={l.gstRate}
                          onChange={(e) => update(l.id, { gstRate: e.target.value })}
                        />
                        <Input
                          id={`item-hsn-${i}`}
                          label="HSN/SAC"
                          inputMode="numeric"
                          maxLength={8}
                          value={l.hsnSac}
                          error={errors[`${l.id}-hsnSac`]}
                          onChange={(e) => update(l.id, { hsnSac: e.target.value.replace(/\D/g, '') })}
                        />
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <Button type="button" variant="secondary" size="sm" disabled={lines.length >= 100} onClick={() => setLines((all) => [...all, emptyLine()])}>
              <Plus size={16} aria-hidden />
              Add item
            </Button>
            <Input id="inv-notes" label="Notes" optional hint="Payment terms, bank or UPI details." maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        )}
      </Async>
    </Modal>
  );
}
