'use client';

import { CreditCard, Landmark, Pencil, Trash2, Wallet } from 'lucide-react';
import { useState } from 'react';
import AccountModal from '@/components/accounts/AccountModal';
import RemovedAccounts, { type Removed } from '@/components/accounts/RemovedAccounts';
import { listOf } from '@/components/transactions/useTransactions';
import PageHeader, { AddButton } from '@/components/layout/PageHeader';
import Amount, { HeroAmount, useSpokenAmount } from '@/components/ui/Amount';
import Button from '@/components/ui/Button';
import { Row, Rows, SectionCard } from '@/components/ui/Card';
import Menu from '@/components/ui/Menu';
import ProgressBar from '@/components/ui/ProgressBar';
import { Async, EmptyState, PartFailed, RowsSkeleton, StatsSkeleton } from '@/components/ui/States';
import { useHideAmounts } from '@/context/HideAmountsContext';
import { accountCaption, accountColor, accountGroups, accountTotals, isBalanceUnknown } from '@/lib/accounts';
import { removeItem } from '@/lib/remove';
import { useGet } from '@/lib/useGet';
import type { Account } from '@/types';

const icons = { bank: Landmark, credit_card: CreditCard, cash: Wallet, wallet: Wallet };

export default function AccountsView() {
  const query = useGet<Account[] | { data: Account[] }>('/accounts');
  // undefined: closed, null: a new account.
  const [editing, setEditing] = useState<Account | null | undefined>();
  const [restoring, setRestoring] = useState(false);
  const removed = useGet<Removed[]>('/accounts/removed');
  const reload = () => {
    query.reload();
    removed.reload();
  };

  return (
    <>
      <PageHeader title="Accounts" action={<AddButton id="add-account-btn" label="Add account" onClick={() => setEditing(null)} />} />
      <Async
        query={query}
        what="your accounts"
        skeleton={
          <div className="space-y-3 md:space-y-4">
            <div className="card"><StatsSkeleton hero={false} stats={2} /></div>
            <div className="card pt-11"><RowsSkeleton rows={3} /></div>
          </div>
        }
      >
        {(data) => (
          <>
            <Accounts
              accounts={listOf(data)}
              onAdd={() => setEditing(null)}
              onEdit={setEditing}
              onChanged={reload}
            />
            {removed.error !== undefined && <div className="mt-4"><PartFailed what="removed accounts" onRetry={removed.reload} /></div>}
            {listOf(removed.data).filter((a) => a.recordedSince).map((a) => (
              <p key={a.id} className="mt-4 rounded-field bg-warning-bg px-3 py-2 text-meta text-warning-text">
                {a.recordedSince} transaction{a.recordedSince === 1 ? ' was' : 's were'} added to {a.name} after it was removed, so no balance includes {a.recordedSince === 1 ? 'it' : 'them'}. Restore the account to count {a.recordedSince === 1 ? 'it' : 'them'}.
              </p>
            ))}
            <p className="mt-4 text-center">
              <Button type="button" size="sm" variant="ghost" id="restore-account-btn" onClick={() => setRestoring(true)}>Restore a removed account</Button>
            </p>
          </>
        )}
      </Async>
      {restoring && <RemovedAccounts onClose={() => setRestoring(false)} onRestored={reload} />}
      {editing !== undefined && <AccountModal account={editing} accounts={listOf(query.data)} onClose={() => setEditing(undefined)} onSaved={query.reload} />}
    </>
  );
}

function Accounts({ accounts, onAdd, onEdit, onChanged }: { accounts: Account[]; onAdd: () => void; onEdit: (a: Account) => void; onChanged: () => void }) {
  if (accounts.length === 0) {
    return (
      <div className="card">
        <EmptyState icon={Landmark} action={<Button type="button" size="sm" variant="secondary" onClick={onAdd}>Add account</Button>}>
          Add your bank accounts, cards and cash to see what you have.
        </EmptyState>
      </div>
    );
  }
  const { held, owed } = accountTotals(accounts);
  return (
    <div className="space-y-3 md:space-y-4" id="accounts-grid">
      <section aria-label="Totals" className="card flex flex-wrap gap-x-10 gap-y-3 p-4">
        <div className="min-w-32 flex-1 sm:max-w-48">
          <p className="text-caption text-text-secondary">In accounts</p>
          <HeroAmount value={held} beside={[owed]} size="title" />
        </div>
        <div className="min-w-32 flex-1 sm:max-w-48">
          <p className="text-caption text-text-secondary">Owed on cards</p>
          <HeroAmount value={owed} beside={[held]} size="title" />
        </div>
      </section>
      {accountGroups(accounts).map((g) => (
        <SectionCard key={g.title} title={g.title}>
          <Rows>
            {g.accounts.map((a) => (
              <AccountRow key={a.id} account={a} onEdit={() => onEdit(a)} onChanged={onChanged} />
            ))}
          </Rows>
        </SectionCard>
      ))}
    </div>
  );
}

function AccountRow({ account: a, onEdit, onChanged }: { account: Account; onEdit: () => void; onChanged: () => void }) {
  const spoken = useSpokenAmount();
  const { hidden } = useHideAmounts();
  const Icon = icons[a.type] ?? Landmark;
  const color = accountColor(a.colorValue);
  const unknown = isBalanceUnknown(a);
  const card = a.type === 'credit_card';
  const balance = a.currentBalance || 0;
  const credit = card && balance < 0;
  const limit = card ? (a.creditLimit ?? 0) : 0;

  const remove = async () => {
    const gone = await removeItem({
      url: `/accounts/${a.id}`,
      title: `Delete ${a.name}?`,
      body: 'The account and its balance will be removed. Its transactions stay. You can restore it from this page.',
      done: 'Account deleted',
      failed: "Couldn't delete the account.",
    });
    if (gone) onChanged();
  };

  return (
    <Row
      icon={
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[10px]" style={{ color, backgroundColor: `${color}1f` }}>
          <Icon size={18} />
        </span>
      }
      title={a.name}
      caption={
        <>
          {accountCaption(a)}
          {limit > 0 && (
            <>
              {/* On its own line: next to the caption the limit would be cut off on phones. */}
              <span className="block">Limit <Amount value={limit} /></span>
              <ProgressBar className="mt-1.5 max-w-60" label={`${a.name}, share of limit used`} value={(balance / limit) * 100} over={balance > limit} hideValue={hidden} />
            </>
          )}
        </>
      }
      value={unknown ? <span className="text-link">Set balance</span> : <Amount value={credit ? -balance : balance} />}
      valueCaption={credit ? 'In credit' : card && balance > 0 ? 'Owed' : undefined}
      onClick={onEdit}
      label={`${a.name}, ${accountCaption(a)}, ${unknown ? 'balance not set' : credit ? `${spoken(-balance)} in credit` : `${card ? 'owed ' : ''}${spoken(balance)}`}. Edit`}
      menu={
        <Menu
          label={`Actions for ${a.name}`}
          items={[
            { label: 'Edit', icon: Pencil, onSelect: onEdit },
            { label: 'Delete', icon: Trash2, danger: true, onSelect: () => void remove() },
          ]}
        />
      }
    />
  );
}
