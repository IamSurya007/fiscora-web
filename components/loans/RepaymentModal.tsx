'use client';

import { useState } from 'react';
import { listOf, useAccounts, useHistory } from '@/components/transactions/useTransactions';
import Amount from '@/components/ui/Amount';
import { Chip } from '@/components/ui/Choice';
import { AmountInput, Input, Select, Switch } from '@/components/ui/Field';
import { FormFooter, MoreDetails, useErrors } from '@/components/ui/form';
import Modal from '@/components/ui/Modal';
import { useFormatINR } from '@/context/HideAmountsContext';
import api from '@/lib/api';
import { amountText, parseAmount, toPaise } from '@/lib/amount';
import { istToday } from '@/lib/dates';
import { loanDue, outstanding } from '@/lib/loans';
import { notify } from '@/lib/notify';
import { defaultAccount } from '@/lib/transactionForm';
import { accountKey } from '@/lib/transactions';
import { useCreateOnce, useSave } from '@/lib/useSave';
import type { Expense, Loan } from '@/types';
import { recordLabel } from './LoanCard';

/** System category for the linked transaction: EMI out for TAKEN, money in for GIVEN. */
export function repaymentCategory(type: Loan['type']) {
  return type === 'TAKEN'
    ? { category: 'Loans & Bills', categoryId: 'finance', subcategoryId: 'finance.loan_emi', isCredit: false }
    : { category: 'Income', categoryId: 'income', subcategoryId: 'income.received', isCredit: true };
}

/** Adding the transaction failed after the repayment itself was saved. */
const ONLY_TRANSACTION = "The repayment is saved, but the transaction could not be added. Try again to add only the transaction.";

export default function RepaymentModal({ loan, onClose, onSaved }: { loan: Loan; onClose: () => void; onSaved: () => void }) {
  const formatINR = useFormatINR();
  const { accounts } = useAccounts();
  const history = useHistory();
  const { busy, error, setError, save } = useSave();
  const saveRepayment = useCreateOnce();
  const saveTransaction = useCreateOnce();
  const { errors, check, clear } = useErrors<'amount' | 'date'>();
  // As it was when the form opened: saving the repayment changes the loan behind it.
  const [{ left, due }] = useState(() => ({ left: outstanding(loan), due: loanDue(loan) }));
  const [initial] = useState(() => amountText(Math.min(due.suggested, left)));
  const [amount, setAmount] = useState(initial);
  const [date, setDate] = useState(() => istToday());
  const [note, setNote] = useState('');
  const [adding, setAdding] = useState(true);
  const [accountId, setAccountId] = useState('');
  const [saved, setSaved] = useState(false);

  const value = parseAmount(amount).value;
  const after = value === undefined ? undefined : toPaise(left - value);
  const account = accountId || defaultAccount(accounts, listOf(history));
  const taken = loan.type === 'TAKEN';

  const chips =
    due.late >= 2
      ? [
          { label: 'Next EMI', amount: due.suggested },
          { label: `All ${due.late} due`, amount: due.lateAmount },
        ]
      : [];

  const close = () => {
    if (saved) onSaved();
    onClose();
  };

  const submit = () => {
    if (!check({ amount: parseAmount(amount, { such: '5,000' }).error, date: date ? undefined : 'Enter a date' })) return;
    void save(async () => {
      if (!saved) {
        const entry = { date, amount: value!, note: note.trim() || undefined };
        await saveRepayment<Loan>(
          `/loans/${loan.id}/repayments`,
          entry,
          // The reply to an earlier try was lost and the form changed since: correct that entry.
          (now) => {
            const kept = new Set((loan.repayments ?? []).map((r) => r.id));
            return api.patch(`/loans/${loan.id}`, {
              repayments: (now.repayments ?? []).map((r) => (kept.has(r.id) ? r : { ...r, ...entry })),
            });
          },
          'id',
        );
        setSaved(true);
      }
      if (adding) {
        const cat = repaymentCategory(loan.type);
        const payload = {
          amount: value!,
          isCredit: cat.isCredit,
          category: cat.category,
          categoryId: cat.categoryId,
          subcategoryId: cat.subcategoryId,
          note: note.trim() || `${taken ? 'Repayment to' : 'Repayment from'} ${loan.name}`,
          merchant: loan.name,
          date: new Date(`${date}T12:00:00+05:30`).toISOString(),
          accountId: account,
        };
        try {
          await saveTransaction<Expense>('/expenses', payload, (t) => api.patch(`/expenses/${t.id}`, payload));
        } catch {
          setError(ONLY_TRANSACTION);
          return;
        }
      }
      notify.success(`${formatINR(value!)} ${taken ? 'paid towards' : 'received from'} ${loan.name}`);
      onSaved();
      onClose();
    });
  };

  return (
    <Modal
      isOpen
      onClose={close}
      title={recordLabel(loan)}
      onSubmit={submit}
      error={error}
      busy={busy}
      // Once the repayment is saved, closing loses nothing but the transaction, which the message says.
      guard={!saved}
      dirty={amount !== initial}
      footer={<FormFooter id="repayment-submit-btn" label="Save" busy={busy} failed={!!error} />}
    >
      <div className="space-y-3.5">
        <p className="text-text-secondary wrap-anywhere">
          {loan.name}, <Amount value={left} /> left
        </p>
        <fieldset disabled={saved} className="min-w-0 space-y-3.5 disabled:opacity-60">
          <AmountInput
            id="repayment-amount"
            label="Amount"
            large
            data-autofocus
            value={amount}
            error={errors.amount}
            onValue={(v) => {
              setAmount(v);
              clear('amount');
            }}
          />
          {chips.length > 0 && (
            <div role="group" aria-label="Suggested amounts" className="flex flex-wrap gap-2 pointer-coarse:gap-y-3">
              {chips.map((c) => (
                <Chip key={c.label} on={value === c.amount} onCard onClick={() => { setAmount(amountText(c.amount)); clear('amount'); }}>
                  {c.label}
                </Chip>
              ))}
            </div>
          )}
          {after !== undefined && !saved && (
            <p role="status" className={`text-meta ${after < 0 ? 'text-warning-text' : 'text-text-secondary'}`}>
              {after < 0 ? (
                <>This is <Amount value={-after} /> more than what is left. The loan will be marked paid.</>
              ) : after === 0 ? (
                'This pays the loan off. It will be marked paid.'
              ) : (
                <>After this, <Amount value={after} /> is left.</>
              )}
            </p>
          )}
          <Input id="repayment-date" label="Date" type="date" value={date} error={errors.date} onChange={(e) => { setDate(e.target.value); clear('date'); }} />
        </fieldset>
        <Switch
          id="repayment-also-transaction"
          label="Also add it to transactions"
          hint={taken ? 'As spending, under Loan EMI' : 'As money received'}
          checked={adding}
          disabled={saved}
          onChange={setAdding}
        />
        {adding && accounts.length > 0 && (
          <Select
            id="repayment-account"
            label="Account"
            options={accounts.map((a) => ({ value: accountKey(a), label: a.name }))}
            value={account}
            onChange={(e) => setAccountId(e.target.value)}
          />
        )}
        <MoreDetails>
          <Input id="repayment-note" label="Note" optional maxLength={200} disabled={saved} value={note} onChange={(e) => setNote(e.target.value)} />
        </MoreDetails>
      </div>
    </Modal>
  );
}
