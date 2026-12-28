'use client';

import { FileText, Users } from 'lucide-react';
import { useState } from 'react';
import BusinessProfileModal from '@/components/customers/BusinessProfileModal';
import PartyModal from '@/components/customers/PartyModal';
import StatusPill, { invoiceStatus } from '@/components/customers/StatusPill';
import PageHeader, { AddButton } from '@/components/layout/PageHeader';
import Amount, { HeroAmount, useSpokenAmount } from '@/components/ui/Amount';
import Button from '@/components/ui/Button';
import { Row, RowIcon, Rows, SectionCard, Stat, Stats } from '@/components/ui/Card';
import { SearchField } from '@/components/ui/Field';
import { Async, EmptyState, RowsSkeleton, StatsSkeleton } from '@/components/ui/States';
import { sumAmounts } from '@/lib/amount';
import { shortDay } from '@/lib/dates';
import { balanceWord, customerContact, type InvoiceSummary, type Party } from '@/lib/ledger';
import { useGet } from '@/lib/useGet';

const EIGHT = 8;

export default function CustomersView() {
  const parties = useGet<Party[]>('/parties');
  const invoices = useGet<InvoiceSummary[]>('/invoices');
  const [open, setOpen] = useState<'add' | 'profile' | null>(null);
  const [search, setSearch] = useState('');
  const [allInvoices, setAllInvoices] = useState(false);
  const spoken = useSpokenAmount();
  const q = search.trim().toLowerCase();

  return (
    <>
      <PageHeader title="Customers" action={<AddButton id="add-party-btn" label="Add customer" onClick={() => setOpen('add')} />} />
      <div className="space-y-3 md:space-y-4">
        <section aria-label="Totals" className="card p-4">
          <Async query={parties} what="your totals" skeleton={<StatsSkeleton />}>
            {(list) => (
              <>
                <p className="text-caption text-text-secondary">You will get</p>
                <HeroAmount value={sumAmounts(list.map((p) => Math.max(p.balance, 0)))} />
                <Stats className="mt-4">
                  <Stat label="Advance received"><Amount value={sumAmounts(list.map((p) => Math.max(-p.balance, 0)))} /></Stat>
                  <Stat label="Unpaid invoices">
                    {invoices.data ? (
                      <Amount value={sumAmounts(invoices.data.filter((i) => i.status !== 'paid').map((i) => i.total))} />
                    ) : (
                      <span className="font-normal text-text-secondary">{invoices.loading ? 'Loading' : "Couldn't load"}</span>
                    )}
                  </Stat>
                </Stats>
              </>
            )}
          </Async>
          <Button type="button" size="sm" variant="secondary" className="mt-4" onClick={() => setOpen('profile')} id="business-profile-btn">
            Business profile
          </Button>
        </section>

        <div className="grid grid-cols-1 items-start gap-3 md:gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <SectionCard title="All customers" className="pb-1">
            <Async query={parties} what="your customers">
              {(list) => {
                const shown = list.filter((p) => p.name.toLowerCase().includes(q) || (/^\d+$/.test(q) && p.phone?.includes(q)));
                if (list.length === 0) {
                  return (
                    <EmptyState icon={Users} action={<Button type="button" size="sm" variant="secondary" onClick={() => setOpen('add')}>Add customer</Button>}>
                      Add a customer to keep track of credit and invoices.
                    </EmptyState>
                  );
                }
                return (
                  <>
                    <div className="px-4 pb-2 pt-1">
                      <SearchField id="party-search" label="Search customers" onCard value={search} onChange={setSearch} />
                    </div>
                    {shown.length === 0 ? (
                      <EmptyState icon={Users} action={<Button type="button" size="sm" variant="secondary" onClick={() => setSearch('')}>Clear search</Button>}>
                        No customers match.
                      </EmptyState>
                    ) : (
                      <Rows id="parties-list">
                        {shown.map((p) => (
                          <Row
                            key={p.id}
                            href={`/customers/${p.id}`}
                            icon={<RowIcon>{p.name.charAt(0).toUpperCase()}</RowIcon>}
                            title={p.name}
                            caption={p.phone ? `+91 ${p.phone}` : 'No phone'}
                            value={<Amount value={Math.abs(p.balance)} />}
                            valueCaption={balanceWord(p.balance)}
                            label={`${p.name}, ${customerContact(p)}, ${balanceWord(p.balance).toLowerCase()} ${spoken(Math.abs(p.balance))}`}
                          />
                        ))}
                      </Rows>
                    )}
                  </>
                );
              }}
            </Async>
          </SectionCard>

          <SectionCard title="Recent invoices" className="pb-1">
            <Async query={invoices} what="your invoices" skeleton={<RowsSkeleton rows={3} />}>
              {(list) =>
                list.length === 0 ? (
                  <EmptyState icon={FileText}>No invoices yet. Open a customer to make one.</EmptyState>
                ) : (
                  <>
                    <Rows plain id="invoices-list">
                      {(allInvoices ? list : list.slice(0, EIGHT)).map((i) => (
                        <Row
                          key={i.id}
                          href={`/customers/invoices/${i.id}`}
                          title={i.number}
                          pill={<StatusPill status={i.status} />}
                          caption={`${i.partyName ?? 'Customer'}, ${shortDay(i.date)}`}
                          value={<Amount value={i.total} />}
                          label={`Invoice ${i.number}, ${i.partyName ?? 'customer'}, ${shortDay(i.date)}, ${spoken(i.total)}, ${invoiceStatus[i.status].toLowerCase()}`}
                        />
                      ))}
                    </Rows>
                    {list.length > EIGHT && !allInvoices && (
                      <div className="flex justify-center py-2">
                        <Button type="button" size="sm" variant="secondary" onClick={() => setAllInvoices(true)}>Show all {list.length}</Button>
                      </div>
                    )}
                  </>
                )
              }
            </Async>
          </SectionCard>
        </div>
      </div>
      {open === 'add' && <PartyModal onClose={() => setOpen(null)} onSaved={parties.reload} />}
      {open === 'profile' && <BusinessProfileModal onClose={() => setOpen(null)} />}
    </>
  );
}
