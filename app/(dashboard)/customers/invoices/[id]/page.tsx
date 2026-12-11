'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import StatusPill from '@/components/customers/StatusPill';
import { formatDate } from '@/lib/formatters';
import { useFormatINR } from '@/context/HideAmountsContext';
import { apiError, STATE_CODES, type InvoiceDetail, type InvoiceStatus } from '@/lib/ledger';
import { ArrowLeft, Printer, CheckCircle2, Trash2, Undo2 } from 'lucide-react';
import toast from 'react-hot-toast';

// Only the invoice sheet is printed; the dashboard chrome is hidden.
const printCss = `
@media print {
  @page { size: A4; margin: 14mm; }
  body * { visibility: hidden !important; }
  #invoice-sheet, #invoice-sheet * { visibility: visible !important; }
  #invoice-sheet { position: fixed; inset: 0; margin: 0; box-shadow: none !important; border: 0 !important; padding: 0 !important; }
  .no-print { display: none !important; }
}`;

export default function InvoicePage() {
  const formatINR = useFormatINR();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [inv, setInv] = useState<InvoiceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<InvoiceDetail>(`/invoices/${id}`);
      setInv(data);
    } catch {
      toast.error('Failed to load invoice');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const setStatus = async (status: InvoiceStatus) => {
    setBusy(true);
    try {
      const { data } = await api.patch<InvoiceDetail>(`/invoices/${id}/status`, { status });
      setInv(data);
      toast.success(status === 'paid' ? 'Marked paid and added to ledger' : 'Status updated');
    } catch (err) {
      toast.error(apiError(err, 'Failed to update invoice'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!inv || !confirm(`Delete invoice ${inv.number} and its ledger entries?`)) return;
    try {
      await api.delete(`/invoices/${id}`);
      toast.success('Invoice deleted');
      router.push(`/customers/${inv.partyId}`);
    } catch {
      toast.error('Failed to delete invoice');
    }
  };

  if (loading) return <Skeleton className="h-[600px] w-full max-w-3xl mx-auto" />;
  if (!inv) {
    return (
      <div className="card p-10 text-center">
        <p className="text-sm text-[#7B8399] mb-3">Invoice not found</p>
        <Link href="/customers" className="text-sm text-[#3D7FE8] font-medium">Back to customers</Link>
      </div>
    );
  }

  const t = inv.totals;
  const gst = t.gstApplicable;
  const seller = inv.seller;
  const pos = inv.placeOfSupply ?? inv.party?.gstin?.slice(0, 2) ?? inv.sellerGstin?.slice(0, 2) ?? null;

  return (
    <div className="space-y-4 animate-slide-up">
      <style>{printCss}</style>

      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 max-w-3xl mx-auto">
        <div className="flex items-center gap-3">
          <Link href={`/customers/${inv.partyId}`} className="p-2 rounded-lg hover:bg-white text-[#7B8399]" aria-label="Back">
            <ArrowLeft size={18} />
          </Link>
          <h1 className="text-xl font-bold text-[#0D1B3E]">{inv.number}</h1>
          <StatusPill status={inv.status} />
        </div>
        <div className="flex flex-wrap gap-2">
          {inv.status === 'paid' ? (
            <Button size="sm" variant="secondary" loading={busy} onClick={() => setStatus('sent')}>
              <Undo2 size={14} /> Mark unpaid
            </Button>
          ) : (
            <Button size="sm" className="!bg-[#1A7A4A] hover:!bg-[#15653d]" loading={busy} onClick={() => setStatus('paid')} id="mark-paid-btn">
              <CheckCircle2 size={14} /> Mark paid
            </Button>
          )}
          <Button size="sm" variant="secondary" onClick={() => window.print()} id="print-btn">
            <Printer size={14} /> Print / PDF
          </Button>
          <Button size="sm" variant="ghost" onClick={remove} aria-label="Delete invoice">
            <Trash2 size={14} className="text-[#C0293E]" />
          </Button>
        </div>
      </div>

      <div id="invoice-sheet" className="card bg-white p-8 max-w-3xl mx-auto text-[#0D1B3E] text-sm">
        <div className="flex justify-between items-start gap-6 border-b border-[#E4E7EF] pb-4">
          <div>
            <p className="text-lg font-bold">{seller?.businessName || 'Your business'}</p>
            {seller?.address && <p className="text-xs text-[#7B8399] whitespace-pre-line max-w-xs">{seller.address}</p>}
            {seller?.phone && <p className="text-xs text-[#7B8399]">Ph: +91 {seller.phone}</p>}
            {inv.sellerGstin && <p className="text-xs font-medium mt-1">GSTIN: {inv.sellerGstin}</p>}
          </div>
          <div className="text-right">
            <p className="text-xl font-bold uppercase tracking-wide">{t.title}</p>
            <p className="text-xs mt-1">No. <span className="font-semibold">{inv.number}</span></p>
            <p className="text-xs">Date: {formatDate(inv.date)}</p>
            {inv.dueDate && <p className="text-xs">Due: {formatDate(inv.dueDate)}</p>}
          </div>
        </div>

        <div className="flex justify-between gap-6 py-4">
          <div>
            <p className="text-xs text-[#7B8399] uppercase">Bill to</p>
            <p className="font-semibold">{inv.party?.name ?? 'Customer'}</p>
            {inv.party?.phone && <p className="text-xs text-[#7B8399]">+91 {inv.party.phone}</p>}
            {inv.party?.gstin && <p className="text-xs">GSTIN: {inv.party.gstin}</p>}
          </div>
          {gst && pos && (
            <div className="text-right">
              <p className="text-xs text-[#7B8399] uppercase">Place of supply</p>
              <p className="text-xs font-medium">{pos} - {STATE_CODES[pos] ?? ''}</p>
            </div>
          )}
        </div>

        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-[#F0F2F6] text-left">
              <th className="p-2">#</th>
              <th className="p-2">Description</th>
              {gst && <th className="p-2">HSN/SAC</th>}
              <th className="p-2 text-right">Qty</th>
              <th className="p-2 text-right">Rate</th>
              {gst && <th className="p-2 text-right">GST</th>}
              <th className="p-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {t.lines.map((l, i) => (
              <tr key={i} className="border-b border-[#E4E7EF]">
                <td className="p-2">{i + 1}</td>
                <td className="p-2">{l.description}</td>
                {gst && <td className="p-2">{l.hsnSac ?? ''}</td>}
                <td className="p-2 text-right">{l.qty}</td>
                <td className="p-2 text-right">{formatINR(l.rate)}</td>
                {gst && <td className="p-2 text-right">{l.gstRate ?? 0}%</td>}
                <td className="p-2 text-right">{formatINR(l.taxable)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end mt-4">
          <div className="w-64 space-y-1">
            <div className="flex justify-between"><span className="text-[#7B8399]">{gst ? 'Taxable value' : 'Subtotal'}</span><span>{formatINR(t.subtotal)}</span></div>
            {gst && (t.interState ? (
              <div className="flex justify-between"><span className="text-[#7B8399]">IGST</span><span>{formatINR(t.igst)}</span></div>
            ) : (
              <>
                <div className="flex justify-between"><span className="text-[#7B8399]">CGST</span><span>{formatINR(t.cgst)}</span></div>
                <div className="flex justify-between"><span className="text-[#7B8399]">SGST</span><span>{formatINR(t.sgst)}</span></div>
              </>
            ))}
            <div className="flex justify-between font-bold text-base border-t border-[#0D1B3E] pt-1"><span>Total</span><span>{formatINR(t.total)}</span></div>
          </div>
        </div>

        {inv.notes && (
          <div className="mt-6">
            <p className="text-xs text-[#7B8399] uppercase">Notes</p>
            <p className="text-xs whitespace-pre-line">{inv.notes}</p>
          </div>
        )}
        {!gst && (
          <p className="mt-6 text-[10px] text-[#7B8399]">Supplier not registered under GST; no tax charged.</p>
        )}
        <p className="mt-8 text-right text-xs">For {seller?.businessName || 'the supplier'}</p>
      </div>
    </div>
  );
}
