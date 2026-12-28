'use client';

import { Printer, Trash2, Undo2 } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import StatusPill from '@/components/customers/StatusPill';
import PageHeader from '@/components/layout/PageHeader';
import Amount from '@/components/ui/Amount';
import Button from '@/components/ui/Button';
import { confirmAction } from '@/components/ui/confirm';
import Menu from '@/components/ui/Menu';
import NotFound from '@/components/ui/NotFound';
import { Async, RowsSkeleton } from '@/components/ui/States';
import { useHideAmounts } from '@/context/HideAmountsContext';
import api, { apiMessage, isNotFound } from '@/lib/api';
import { fullDay } from '@/lib/dates';
import { formatINR } from '@/lib/formatters';
import { STATE_CODES, type InvoiceDetail, type InvoiceStatus } from '@/lib/ledger';
import { notify } from '@/lib/notify';
import { removeItem } from '@/lib/remove';
import { useGet } from '@/lib/useGet';

/** True while the page is being printed, also from the browser's own menu. */
function usePrinting() {
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    // The browser takes its picture as soon as this handler returns.
    const start = () => flushSync(() => setPrinting(true));
    const end = () => setPrinting(false);
    window.addEventListener('beforeprint', start);
    window.addEventListener('afterprint', end);
    return () => {
      window.removeEventListener('beforeprint', start);
      window.removeEventListener('afterprint', end);
    };
  }, []);
  return printing;
}

export default function InvoiceView() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { hidden } = useHideAmounts();
  const query = useGet<InvoiceDetail>(`/invoices/${encodeURIComponent(id)}`);
  const [busy, setBusy] = useState(false);
  const inv = query.data;
  const back = inv ? { href: `/customers/${inv.partyId}`, label: 'Back to the customer' } : { href: '/customers', label: 'Back to Customers' };

  if (isNotFound(query.error)) {
    return (
      <>
        <PageHeader title="Invoice" back={back} />
        <NotFound title="This invoice doesn't exist" href="/customers" link="Go to Customers" />
      </>
    );
  }

  const setStatus = async (status: InvoiceStatus) => {
    setBusy(true);
    try {
      const { data } = await api.patch<InvoiceDetail>(`/invoices/${id}/status`, { status });
      query.setData(() => data);
      notify.success(status === 'paid' ? 'Marked paid and added to the entries' : 'Marked unpaid');
    } catch (err) {
      notify.error(apiMessage(err, "Couldn't change the invoice."));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const gone = await removeItem({
      url: `/invoices/${id}`,
      title: `Delete invoice ${inv!.number}?`,
      body: "The invoice and its entries will be deleted, and the customer's balance will change. This can't be undone.",
      done: 'Invoice deleted',
      failed: "Couldn't delete the invoice.",
    });
    if (gone) router.push(`/customers/${inv!.partyId}`);
  };

  const print = async () => {
    if (hidden) {
      const sure = await confirmAction({
        title: 'Print with amounts?',
        body: 'Amounts are hidden on screen. They will be printed.',
        confirmLabel: 'Print',
      });
      if (!sure) return;
    }
    window.print();
  };

  return (
    <>
      <PageHeader
        title={inv?.number ?? 'Invoice'}
        back={back}
        className="print:hidden"
        action={
          inv && (
            <Menu
              label={`Actions for ${inv.number}`}
              items={[
                inv.status === 'paid' && { label: 'Mark unpaid', icon: Undo2, disabled: busy, onSelect: () => void setStatus('sent') },
                { label: 'Delete', icon: Trash2, danger: true, onSelect: () => void remove() },
              ]}
            />
          )
        }
      />
      <div className="mx-auto max-w-[760px]">
        {inv && (
          <div className="mb-3 flex flex-wrap items-center gap-2 md:mb-4 print:hidden">
            <StatusPill status={inv.status} />
            <span className="flex-1" />
            <Button type="button" variant="secondary" onClick={() => void print()} id="print-btn">
              <Printer size={16} aria-hidden />
              Print
            </Button>
            {inv.status !== 'paid' && (
              <Button type="button" loading={busy} onClick={() => void setStatus('paid')} id="mark-paid-btn">
                Mark paid
              </Button>
            )}
          </div>
        )}
        <Async query={query} what="this invoice" skeleton={<div className="card py-4"><RowsSkeleton rows={6} /></div>}>
          {(data) => <Sheet inv={data} />}
        </Async>
      </div>
    </>
  );
}

function Sheet({ inv }: { inv: InvoiceDetail }) {
  const printing = usePrinting();
  const money = (value: number) => (printing ? <span className="tnum">{formatINR(value)}</span> : <Amount value={value} />);
  const t = inv.totals;
  const gst = t.gstApplicable;
  const seller = inv.seller;
  const place = inv.placeOfSupply ?? inv.party?.gstin?.slice(0, 2) ?? inv.sellerGstin?.slice(0, 2) ?? null;
  const totals = [
    { label: gst ? 'Taxable value' : 'Subtotal', value: t.subtotal },
    ...(gst ? (t.interState ? [{ label: 'IGST', value: t.igst }] : [{ label: 'CGST', value: t.cgst }, { label: 'SGST', value: t.sgst }]) : []),
  ];

  return (
    <article id="invoice-sheet" aria-label={`Invoice ${inv.number}`} className="card print-flow p-5 md:p-8 print:rounded-none print:border-0! print:p-0">
      <div className="flex flex-wrap justify-between gap-x-8 gap-y-4">
        <div className="min-w-0 wrap-anywhere">
          <p className="text-heading">{seller?.businessName || 'Your business'}</p>
          {seller?.address && <p className="whitespace-pre-line text-text-secondary">{seller.address}</p>}
          {seller?.phone && <p className="text-text-secondary">Phone: +91 {seller.phone}</p>}
          {inv.sellerGstin && <p className="text-text-secondary">GSTIN: {inv.sellerGstin}</p>}
        </div>
        <dl className="grid grid-cols-[auto_auto] content-start gap-x-4 gap-y-1">
          <dt className="text-text-secondary">{t.title}</dt>
          <dd className="font-medium wrap-anywhere">{inv.number}</dd>
          <dt className="text-text-secondary">Date</dt>
          <dd>{fullDay(inv.date)}</dd>
          {inv.dueDate && (
            <>
              <dt className="text-text-secondary">Due</dt>
              <dd>{fullDay(inv.dueDate)}</dd>
            </>
          )}
        </dl>
      </div>

      <div className="mt-6 flex flex-wrap justify-between gap-x-8 gap-y-4 border-t border-border-light pt-4">
        <div className="min-w-0 wrap-anywhere">
          <p className="text-caption text-text-secondary">Bill to</p>
          <p className="font-medium">{inv.party?.name ?? 'Customer'}</p>
          {inv.party?.phone && <p className="text-text-secondary">+91 {inv.party.phone}</p>}
          {inv.party?.gstin && <p className="text-text-secondary">GSTIN: {inv.party.gstin}</p>}
        </div>
        {gst && place && (
          <div>
            <p className="text-caption text-text-secondary">Place of supply</p>
            <p>{place} - {STATE_CODES[place] ?? ''}</p>
          </div>
        )}
      </div>

      {/* Phones get rows; the table stays for wider screens and for paper of any window. */}
      <ul className="mt-5 border-t border-border-light md:hidden print:hidden">
        {t.lines.map((l, i) => (
          <li key={i} className="flex flex-wrap justify-between gap-x-4 border-b border-border-light py-2.5">
            <span className="min-w-0 flex-1 basis-32">
              <span className="block wrap-anywhere">{l.description}</span>
              <span className="block text-caption text-text-secondary">
                {l.qty} × {money(l.rate)}
                {gst && `, GST ${l.gstRate ?? 0}%`}
                {gst && l.hsnSac && `, HSN/SAC ${l.hsnSac}`}
              </span>
            </span>
            <span className="font-medium">{money(l.taxable)}</span>
          </li>
        ))}
      </ul>
      <table className="mt-5 hidden w-full border-t border-border-light md:table print:table">
        <thead>
          <tr className="text-left text-caption text-text-secondary [&>th]:border-b [&>th]:border-border-light [&>th]:px-2 [&>th]:py-2 [&>th]:font-medium">
            <th scope="col" className="w-8 pl-0!">#</th>
            <th scope="col">Description</th>
            {gst && <th scope="col">HSN/SAC</th>}
            <th scope="col" className="text-right">Quantity</th>
            <th scope="col" className="text-right">Rate</th>
            {gst && <th scope="col" className="text-right">GST</th>}
            <th scope="col" className="pr-0! text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {t.lines.map((l, i) => (
            <tr key={i} className="align-top [&>td]:border-b [&>td]:border-border-light [&>td]:px-2 [&>td]:py-2">
              <td className="pl-0! text-text-secondary">{i + 1}</td>
              <td className="wrap-anywhere">{l.description}</td>
              {gst && <td>{l.hsnSac ?? ''}</td>}
              <td className="tnum text-right">{l.qty}</td>
              <td className="text-right">{money(l.rate)}</td>
              {gst && <td className="text-right">{l.gstRate ?? 0}%</td>}
              <td className="pr-0! text-right">{money(l.taxable)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="ml-auto mt-4 max-w-72 break-inside-avoid space-y-1.5">
        {totals.map((r) => (
          <div key={r.label} className="flex justify-between gap-4">
            <dt className="text-text-secondary">{r.label}</dt>
            <dd>{money(r.value)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 border-t border-border-light pt-2 text-heading">
          <dt>Total</dt>
          <dd>{money(t.total)}</dd>
        </div>
      </dl>

      {inv.notes && (
        <div className="mt-6 break-inside-avoid">
          <p className="text-caption text-text-secondary">Notes</p>
          <p className="whitespace-pre-line wrap-anywhere">{inv.notes}</p>
        </div>
      )}
      {!gst && <p className="mt-6 text-caption text-text-secondary">Supplier not registered under GST; no tax charged.</p>}
      <p className="mt-8 text-text-secondary">For {seller?.businessName || 'the supplier'}</p>
    </article>
  );
}
