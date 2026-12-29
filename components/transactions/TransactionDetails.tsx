'use client';

import { ArrowLeftRight, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import CategoryIcon from '@/components/categories/CategoryIcon';
import CategoryPicker from '@/components/categories/CategoryPicker';
import Amount, { HeroAmount } from '@/components/ui/Amount';
import Button from '@/components/ui/Button';
import { RowIcon } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Choice';
import DetailSheet, { Fact, Facts } from '@/components/ui/DetailSheet';
import { Switch } from '@/components/ui/Field';
import api, { apiMessage } from '@/lib/api';
import type { CategoryRegistry } from '@/lib/categories';
import { dayHeader } from '@/lib/dates';
import { notify } from '@/lib/notify';
import {
  accountName, amountClass, categoryFields, categoryLabel, isCounted, isRemovedAccount, methods, sameCategory, sources, transactionKind, transactionTitle,
  type CategoryValue,
} from '@/lib/transactions';
import type { Account, Expense } from '@/types';
import { changeCategory, othersAtMerchant, saveEach } from './changes';

const time = (date: string) =>
  new Date(date).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });

export default function TransactionDetails({
  transaction: t, accounts, accountsLoaded, categories, recent, onChange, onChanged, onEdit, onDelete, onClose,
}: {
  transaction: Expense;
  accounts: Account[];
  accountsLoaded: boolean;
  categories: CategoryRegistry;
  recent: CategoryValue[];
  /** Shows a change in the list at once. */
  onChange: (t: Expense) => void;
  /** Something was saved that totals depend on. [others]: rows other than this one changed too. */
  onChanged: (others?: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [picking, setPicking] = useState(false);
  const [others, setOthers] = useState<{ value: CategoryValue; ids: string[] }>();
  const [busy, setBusy] = useState(false);

  const kind = transactionKind(t);
  const title = transactionTitle(t, categories, accounts, accountsLoaded);
  const incoming = t.amount < 0;
  const split = !!t.splits && t.splits.length > 1;
  const { parent, sub } = categories.resolve(t);
  const current: CategoryValue = { categoryId: parent.id, subcategoryId: sub?.id ?? null };
  const chips = [current, ...recent.filter((r) => !sameCategory(r, current)).slice(0, 2)];
  const source = sources[t.source];
  const method = methods.find((m) => m.value === t.method)?.label;
  const account = accountName(accounts, t.accountId, accountsLoaded);
  const removed = [t.accountId, t.transferAccountId].some((id) => isRemovedAccount(accounts, id, accountsLoaded));

  const saveChange = async (body: object, failed: string) => {
    if (busy) return;
    setBusy(true);
    try {
      const { data } = await api.patch<Expense>(`/expenses/${t.id}`, body);
      onChange(data);
      onChanged();
    } catch (err) {
      notify.error(apiMessage(err, failed));
    } finally {
      setBusy(false);
    }
  };

  const pick = async (value: CategoryValue) => {
    setPicking(false);
    if (busy || sameCategory(value, current)) return;
    setBusy(true);
    setOthers(undefined);
    const saved = await changeCategory(t, value, categories, (next) => {
      onChange(next);
      onChanged();
    });
    setBusy(false);
    if (!saved) return;
    const rest = await othersAtMerchant(t, value).catch(() => []);
    if (rest.length) setOthers({ value, ids: rest.map((o) => o.id) });
  };

  const moveAll = async () => {
    if (!others || busy) return;
    setBusy(true);
    const body = { ...categoryFields(others.value, categories), needsReview: false };
    const { done, failed } = await saveEach(others.ids, (id) => api.patch(`/expenses/${id}`, body));
    setBusy(false);
    setOthers(failed ? { ...others, ids: others.ids.filter((id) => !done.includes(id)) } : undefined);
    if (done.length) onChanged(true);
    const name = categoryLabel(others.value, categories);
    if (failed) notify.error(`${done.length} of ${done.length + failed} moved to ${name}. ${failed} could not be saved.`);
    else notify.success(`${done.length} payment${done.length === 1 ? '' : 's'} moved to ${name}`);
  };

  return (
    <DetailSheet
      panel
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="danger-text" onClick={onDelete} className="mr-auto -ml-2">
            Delete
          </Button>
          <Button type="button" variant={t.needsReview ? 'secondary' : 'primary'} onClick={onEdit}>
            Edit
          </Button>
          {t.needsReview && (
            <Button type="button" disabled={busy} onClick={() => void saveChange({ needsReview: false }, "Couldn't approve the transaction.")}>
              Looks right
            </Button>
          )}
        </>
      }
    >
      <div className="flex items-center gap-3 text-text-secondary">
        {kind === 'transfer' ? (
          <RowIcon>
            <ArrowLeftRight size={18} />
          </RowIcon>
        ) : (
          <CategoryIcon category={sub ?? parent} size={36} />
        )}
        {dayHeader(t.date)}, {time(t.date)}
      </div>
      <HeroAmount value={Math.abs(t.amount)} plus={kind === 'income'} className={`mt-3 ${amountClass[kind]}`} />

      {t.needsReview && (
        <p className="mt-2 rounded-field bg-warning-bg px-3 py-2 text-meta text-warning-text">
          {source?.ask ?? 'Added for you. Is this right?'}
        </p>
      )}

      {removed && (
        <p className="mt-3 rounded-field bg-warning-bg px-3 py-2 text-meta text-warning-text">
          {kind === 'transfer' ? 'An account in this transfer was removed, so its side is in no balance.' : 'Its account was removed, so no balance includes this amount.'}{' '}
          <Link href="/accounts" className="font-medium underline">Restore the account</Link>
        </p>
      )}

      {kind === 'transfer' ? (
        <p className="mt-3 text-text-secondary">Moved between your own accounts, so it is not spending.</p>
      ) : split ? (
        <section aria-label={`Split in ${t.splits!.length}`} className="mt-4">
          <h3 className="mb-1 text-meta font-medium text-text-secondary">Split in {t.splits!.length}</h3>
          <ul>
            {t.splits!.map((l, i) => {
              const c = categories.resolve({ ...l, amount: t.amount });
              return (
                <li key={i} className="flex min-h-10 items-center gap-3">
                  <CategoryIcon category={c.sub ?? c.parent} size={24} />
                  <span className="min-w-0 flex-1 wrap-anywhere">{(c.sub ?? c.parent).name}</span>
                  <Amount value={Math.abs(l.amount)} className="font-medium" />
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <div role="group" aria-label="Category" className="mt-4 flex flex-wrap gap-2 pointer-coarse:gap-y-3">
          {chips.map((c) => (
            <Chip
              key={c.subcategoryId ?? c.categoryId}
              on={sameCategory(c, current)}
              onCard
              disabled={busy}
              onClick={() => void pick(c)}
              className="max-w-full"
            >
              <span className="truncate">{categoryLabel(c, categories)}</span>
            </Chip>
          ))}
          <Chip on={false} aria-pressed={undefined} aria-haspopup="dialog" onCard disabled={busy} onClick={() => setPicking(true)}>
            <Plus size={14} aria-hidden /> More
          </Chip>
        </div>
      )}

      {others && (
        <div role="status" className="mt-3 rounded-field bg-input-fill p-3">
          <p>
            Move your {others.ids.length} other {t.merchant} payment{others.ids.length === 1 ? '' : 's'} too?
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => setOthers(undefined)}>
              Only this one
            </Button>
            <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => void moveAll()}>
              Move all
            </Button>
          </div>
        </div>
      )}

      <div className="mt-4">
        <Facts>
          {kind === 'transfer' ? (
            <>
              <Fact label="From">{account}</Fact>
              <Fact label="To">{accountName(accounts, t.transferAccountId, accountsLoaded)}</Fact>
            </>
          ) : (
            <Fact label={incoming ? 'Received in' : 'Paid from'}>
              {account}
              {method ? `, ${method}` : ''}
            </Fact>
          )}
          {source && <Fact label="Added from">{source.from}</Fact>}
          {t.scope === 'business' && <Fact label="For">Business</Fact>}
          {t.note && t.note !== title && <Fact label="Note">{t.note}</Fact>}
          {!!t.tdsAmount && (
            <Fact label="TDS deducted">
              <Amount value={t.tdsAmount} />
            </Fact>
          )}
          {(t.spreadMonths ?? 1) > 1 && <Fact label="Budget">Spread over {t.spreadMonths} months</Fact>}
        </Facts>
        {kind !== 'transfer' && (
          <div className="border-t border-border-light pt-1">
            <Switch
              label={incoming ? 'Count as income' : 'Count as spending'}
              checked={isCounted(t)}
              disabled={busy}
              onChange={(on) => void saveChange({ isCountedAsSpend: on, needsReview: !!t.needsReview }, "Couldn't save the change.")}
            />
          </div>
        )}
      </div>

      {picking && (
        <CategoryPicker
          registry={categories}
          kind={incoming ? 'income' : 'expense'}
          value={current}
          recent={recent}
          onPick={(v) => void pick(v)}
          onClose={() => setPicking(false)}
        />
      )}
    </DetailSheet>
  );
}
