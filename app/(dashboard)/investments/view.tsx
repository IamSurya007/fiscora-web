'use client';

import { TrendingUp } from 'lucide-react';
import { useState } from 'react';
import InvestmentCard from '@/components/investments/InvestmentCard';
import InvestmentDetails from '@/components/investments/InvestmentDetails';
import InvestmentModal, { ValueModal } from '@/components/investments/InvestmentModal';
import PageHeader, { AddButton } from '@/components/layout/PageHeader';
import { listOf } from '@/components/transactions/useTransactions';
import { HeroAmount } from '@/components/ui/Amount';
import Button from '@/components/ui/Button';
import { CardGroup } from '@/components/ui/Fold';
import { Async, EmptyState, RowsSkeleton, StatsSkeleton } from '@/components/ui/States';
import { fullDay } from '@/lib/dates';
import { investmentGroups, investmentSummary, investmentTitle } from '@/lib/investments';
import { removeItem } from '@/lib/remove';
import { useGet } from '@/lib/useGet';
import type { Investment } from '@/types';

export default function InvestmentsView() {
  const query = useGet<Investment[] | { data: Investment[] }>('/investments');
  const list = listOf(query.data);
  const [openId, setOpenId] = useState<string | null>(null);
  const [valueId, setValueId] = useState<string | null>(null);
  // undefined: closed, null: a new one.
  const [editing, setEditing] = useState<Investment | null | undefined>();
  const opened = list.find((i) => i.id === openId);
  const valuing = list.find((i) => i.id === valueId);

  const remove = async (inv: Investment) => {
    const gone = await removeItem({
      url: `/investments/${inv.id}`,
      title: `Delete ${investmentTitle(inv)}?`,
      body: "The investment will be deleted. This can't be undone.",
      done: 'Investment deleted',
      failed: "Couldn't delete the investment.",
    });
    if (!gone) return;
    setOpenId(null);
    setEditing(undefined);
    query.reload();
  };

  return (
    <>
      <PageHeader title="Investments" action={<AddButton id="add-investment-btn" label="Add investment" onClick={() => setEditing(null)} />} />
      <Async
        query={query}
        what="your investments"
        skeleton={
          <div className="space-y-3 md:space-y-4">
            <div className="card"><StatsSkeleton hero={false} /></div>
            <div className="card py-2"><RowsSkeleton rows={3} /></div>
          </div>
        }
      >
        {() => <Investments list={list} onAdd={() => setEditing(null)} onOpen={setOpenId} onValue={setValueId} />}
      </Async>
      {opened && !valuing && editing === undefined && (
        <InvestmentDetails
          key={opened.id}
          investment={opened}
          onClose={() => setOpenId(null)}
          onEdit={() => setEditing(opened)}
          onValue={() => setValueId(opened.id)}
          onDelete={() => void remove(opened)}
        />
      )}
      {valuing && <ValueModal key={valuing.id} investment={valuing} onClose={() => setValueId(null)} onSaved={query.reload} />}
      {editing !== undefined && (
        <InvestmentModal
          investment={editing}
          onClose={() => setEditing(undefined)}
          onSaved={query.reload}
          onDelete={editing ? () => void remove(editing) : undefined}
        />
      )}
    </>
  );
}

function Investments({ list, onAdd, onOpen, onValue }: { list: Investment[]; onAdd: () => void; onOpen: (id: string) => void; onValue: (id: string) => void }) {
  if (list.length === 0) {
    return (
      <div className="card">
        <EmptyState icon={TrendingUp} action={<Button type="button" size="sm" variant="secondary" onClick={onAdd}>Add investment</Button>}>
          Add your deposits, SIPs and funds to follow them in one place.
        </EmptyState>
      </div>
    );
  }
  const { matured, active } = investmentGroups(list);
  const { deposits, monthly, next } = investmentSummary(list);
  const stats = [
    { label: 'In deposits', value: deposits },
    { label: 'Going in monthly', value: monthly },
  ].filter((s) => s.value > 0);
  const cards = (items: Investment[]) => items.map((i) => <InvestmentCard key={i.id} inv={i} onOpen={() => onOpen(i.id)} onValue={() => onValue(i.id)} />);
  return (
    <div className="space-y-4 md:space-y-6" id="investments-list">
      {(stats.length > 0 || next) && (
        <section aria-label="Summary" className="card p-4">
          {stats.length > 0 && (
            <div className="flex flex-wrap gap-x-10 gap-y-3">
              {stats.map((s) => (
                <div key={s.label} className="min-w-32 flex-1 sm:flex-none">
                  <p className="text-caption text-text-secondary">{s.label}</p>
                  <HeroAmount value={s.value} size="title" />
                </div>
              ))}
            </div>
          )}
          {next?.maturityDate && (
            <p className={`text-meta text-text-secondary ${stats.length ? 'mt-3' : ''}`}>
              Next to mature: {investmentTitle(next)}, {fullDay(next.maturityDate)}
            </p>
          )}
        </section>
      )}
      {matured.length > 0 && <CardGroup title="Matured">{cards(matured)}</CardGroup>}
      {active.length > 0 && <CardGroup title={matured.length ? 'Active' : 'All investments'}>{cards(active)}</CardGroup>}
    </div>
  );
}
