'use client';

import { useRef, useState } from 'react';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { Async, EmptyState, RowsSkeleton } from '@/components/ui/States';
import api, { apiMessage } from '@/lib/api';
import { shortDay } from '@/lib/dates';
import { notify } from '@/lib/notify';
import { useGet } from '@/lib/useGet';

export interface Removed {
  id: string;
  name: string;
  removedAt: string;
  transactionCount: number;
  /** Live transactions made after it was removed. Older servers don't send it. */
  recordedSince?: number;
}

const payments = (n: number) => `${n} transaction${n === 1 ? '' : 's'}`;

/** Accounts that were deleted, each with a way back. */
export default function RemovedAccounts({ onClose, onRestored }: { onClose: () => void; onRestored: () => void }) {
  const query = useGet<Removed[]>('/accounts/removed');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const working = useRef(false);

  const restore = async (a: Removed) => {
    if (working.current) return;
    working.current = true;
    setBusy(a.id);
    setError(null);
    try {
      const { data } = await api.post<{ restoredTransactions: number }>(`/accounts/${a.id}/restore`);
      const n = data.restoredTransactions;
      notify.success(`${a.name} restored${n > 0 ? ` with ${payments(n)}` : ''}`);
      onRestored();
      onClose();
    } catch (err) {
      setError(apiMessage(err, `Couldn't restore ${a.name}. Try again.`));
    } finally {
      working.current = false;
      setBusy(null);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Restore a removed account" busy={busy !== null} error={error} quietFocus>
      <Async query={query} what="removed accounts" skeleton={<RowsSkeleton rows={2} />}>
        {(list) =>
          list.length === 0 ? (
            <EmptyState>No removed accounts.</EmptyState>
          ) : (
            <>
              <p className="text-text-secondary">The account comes back with its balance and the transactions that were deleted with it.</p>
              <ul className="mt-2 divide-y divide-border-light">
                {list.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{a.name}</p>
                      <p className="text-caption text-text-secondary">
                        Removed {shortDay(a.removedAt)}
                        {a.transactionCount > 0 && `, ${payments(a.transactionCount)}`}
                      </p>
                    </div>
                    <Button type="button" size="sm" variant="secondary" aria-label={`Restore ${a.name}`} loading={busy === a.id} disabled={busy !== null} onClick={() => void restore(a)}>
                      Restore
                    </Button>
                  </li>
                ))}
              </ul>
            </>
          )
        }
      </Async>
    </Modal>
  );
}
