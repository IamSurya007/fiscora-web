'use client';

import { Check, FileText, MessageCircle, Pencil, Trash2 } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import EntryModal from '@/components/customers/EntryModal';
import InvoiceModal from '@/components/customers/InvoiceModal';
import PartyModal from '@/components/customers/PartyModal';
import StatusPill, { invoiceStatus } from '@/components/customers/StatusPill';
import PageHeader from '@/components/layout/PageHeader';
import Amount, { HeroAmount, useSpokenAmount } from '@/components/ui/Amount';
import Button from '@/components/ui/Button';
import { Row, Rows, SectionCard } from '@/components/ui/Card';
import { confirmAction } from '@/components/ui/confirm';
import Menu from '@/components/ui/Menu';
import NotFound from '@/components/ui/NotFound';
import { Async, EmptyState, RowsSkeleton, StatsSkeleton } from '@/components/ui/States';
import { useFormatINR } from '@/context/HideAmountsContext';
import api, { apiMessage, isNotFound } from '@/lib/api';
import { shortDay } from '@/lib/dates';
import { customerContact, type EntryDirection, type InvoiceSummary, type LedgerEntry, type Party } from '@/lib/ledger';
import { notify } from '@/lib/notify';
import { removeItem } from '@/lib/remove';
import { useGet } from '@/lib/useGet';

type PartyDetail = Party & { entries: LedgerEntry[] };

const back = { href: '/customers', label: 'Back to Customers' };

export default function CustomerView() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const formatINR = useFormatINR();
  const spoken = useSpokenAmount();
  const query = useGet<PartyDetail>(`/parties/${encodeURIComponent(id)}`);
  const invoices = useGet<InvoiceSummary[]>('/invoices', { partyId: id });
  const [entry, setEntry] = useState<EntryDirection | null>(null);
  const [open, setOpen] = useState<'edit' | 'invoice' | null>(null);
  const [reminding, setReminding] = useState(false);
  const party = query.data;

  if (isNotFound(query.error)) {
    return (
      <>
        <PageHeader title="Customer" back={back} />
        <NotFound title="This customer doesn't exist" href="/customers" link="Go to Customers" />
      </>
    );
  }

  const reload = () => {
    query.reload();
    invoices.reload();
  };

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
      notify.error(apiMessage(err, "Couldn't create the reminder."));
    } finally {
      setReminding(false);
    }
  };

  const deleteEntry = async (e: LedgerEntry) => {
    const gone = await removeItem({
      url: `/parties/${id}/entries/${e.id}`,
      title: `Delete the entry of ${shortDay(e.date)}?`,
      body: `${formatINR(e.amount)} ${e.direction === 'gave' ? 'you gave' : 'you got'} will be taken out of the balance. This can't be undone.`,
      done: 'Entry deleted',
      failed: "Couldn't delete the entry.",
    });
    if (gone) reload();
  };

  const deleteParty = async () => {
    const gone = await removeItem({
      url: `/parties/${id}`,
      title: `Delete ${party!.name}?`,
      body: "The customer, all their entries and all their invoices will be deleted. This can't be undone.",
      done: 'Customer deleted',
      failed: "Couldn't delete the customer.",
    });
    if (gone) router.push('/customers');
  };

  const markPaid = async (inv: InvoiceSummary) => {
    const sure = await confirmAction({
      title: `Mark ${inv.number} as paid?`,
      body: `A payment of ${formatINR(inv.total)} will be added to the entries.`,
      confirmLabel: 'Mark paid',
    });
    if (!sure) return;
    try {
      await api.patch(`/invoices/${inv.id}/status`, { status: 'paid' });
      notify.success(`${inv.number} marked paid`);
      reload();
    } catch (err) {
      notify.error(apiMessage(err, "Couldn't change the invoice."));
    }
  };

  return (
    <>
      <PageHeader
        title={party?.name ?? 'Customer'}
        back={back}
        action={
          party && (
            <Menu
              label={`Actions for ${party.name}`}
              items={[
                { label: 'Edit', icon: Pencil, onSelect: () => setOpen('edit') },
                { label: 'Delete', icon: Trash2, danger: true, onSelect: () => void deleteParty() },
              ]}
            />
          )
        }
      />
      <div className="space-y-3 md:space-y-4">
        <section aria-label="Balance" className="card p-4">
          <Async query={query} what="this customer" skeleton={<StatsSkeleton stats={1} />}>
            {(p) => {
              const bal = p.balance;
              const why = !p.phone ? 'Add a mobile number to send a reminder.' : bal <= 0 ? 'Nothing is due, so there is no reminder to send.' : '';
              return (
                <>
                  <p className="text-text-secondary wrap-anywhere">{customerContact(p)}</p>
                  <p className="mt-3 text-caption text-text-secondary">{bal > 0 ? 'You will get' : bal < 0 ? 'Advance received (you owe)' : 'All settled'}</p>
                  <HeroAmount value={Math.abs(bal)} />
                  <div className="mt-4 flex flex-wrap gap-2 pointer-coarse:gap-y-3">
                    <Button type="button" variant="secondary" onClick={() => setEntry('gave')} id="entry-gave-btn">You gave</Button>
                    <Button type="button" variant="secondary" onClick={() => setEntry('got')} id="entry-got-btn">You got</Button>
                    <Button
                      type="button"
                      onClick={() => void remind()}
                      loading={reminding}
                      disabled={!!why}
                      aria-describedby={why ? 'remind-why' : undefined}
                      id="remind-btn"
                    >
                      <MessageCircle size={16} aria-hidden />
                      Remind
                    </Button>
                  </div>
                  {why && <p id="remind-why" className="mt-2 text-caption text-text-secondary">{why}</p>}
                </>
              );
            }}
          </Async>
        </section>

        <div className="grid grid-cols-1 items-start gap-3 md:gap-4 lg:grid-cols-2">
          <SectionCard title="Entries" className="pb-1">
            <Async query={query} what="the entries" skeleton={<RowsSkeleton rows={3} />}>
              {(p) =>
                p.entries.length === 0 ? (
                  <EmptyState icon={FileText}>No entries yet. Record what you gave or got.</EmptyState>
                ) : (
                  <Rows plain id="entries-list">
                    {p.entries.map((e) => {
                      const title = e.note || (e.direction === 'gave' ? 'Credit given' : 'Payment received');
                      const word = e.direction === 'gave' ? 'You gave' : 'You got';
                      return (
                        <Row
                          key={e.id}
                          href={e.invoiceId ? `/customers/invoices/${e.invoiceId}` : undefined}
                          title={title}
                          caption={`${shortDay(e.date)}${e.invoiceId ? ', from an invoice' : ''}`}
                          value={<Amount value={e.amount} />}
                          valueCaption={word}
                          label={`${title}, ${shortDay(e.date)}, ${word.toLowerCase()} ${spoken(e.amount)}`}
                          menu={
                            !e.invoiceId && (
                              <Menu
                                label={`Actions for ${title}, ${shortDay(e.date)}`}
                                items={[{ label: 'Delete', icon: Trash2, danger: true, onSelect: () => void deleteEntry(e) }]}
                              />
                            )
                          }
                        />
                      );
                    })}
                  </Rows>
                )
              }
            </Async>
          </SectionCard>

          <SectionCard
            title="Invoices"
            className="pb-1"
            action={
              <Button type="button" size="sm" variant="secondary" disabled={!party} onClick={() => setOpen('invoice')} id="new-invoice-btn" className="mt-1.5">
                New invoice
              </Button>
            }
          >
            <Async query={invoices} what="the invoices" skeleton={<RowsSkeleton rows={2} />}>
              {(list) =>
                list.length === 0 ? (
                  <EmptyState icon={FileText}>No invoices yet.</EmptyState>
                ) : (
                  <Rows plain>
                    {list.map((i) => (
                      <Row
                        key={i.id}
                        href={`/customers/invoices/${i.id}`}
                        title={i.number}
                        pill={<StatusPill status={i.status} />}
                        caption={shortDay(i.date)}
                        value={<Amount value={i.total} />}
                        label={`Invoice ${i.number}, ${shortDay(i.date)}, ${spoken(i.total)}, ${invoiceStatus[i.status].toLowerCase()}`}
                        menu={
                          i.status !== 'paid' && (
                            <Menu label={`Actions for ${i.number}`} items={[{ label: 'Mark paid', icon: Check, onSelect: () => void markPaid(i) }]} />
                          )
                        }
                      />
                    ))}
                  </Rows>
                )
              }
            </Async>
          </SectionCard>
        </div>
      </div>

      {party && entry && <EntryModal party={party} direction={entry} onClose={() => setEntry(null)} onSaved={reload} />}
      {party && open === 'edit' && <PartyModal party={party} onClose={() => setOpen(null)} onSaved={reload} />}
      {party && open === 'invoice' && <InvoiceModal party={party} onClose={() => setOpen(null)} onCreated={(invoiceId) => router.push(`/customers/invoices/${invoiceId}`)} />}
    </>
  );
}
