/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, inject, it } from 'vitest';
import { dialog, go, settled, start, text, type Session } from '../browser';

const url = inject('realApi');

/** A new user on the real API, with today's real date. */
async function signIn(name: string): Promise<Session & { get: (path: string) => Promise<any>; send: (method: string, path: string, body?: object) => Promise<any> }> {
  const uid = `user-${name}`;
  const s = await start({ real: { url, uid }, now: new Date().toISOString() });
  const send = async (method: string, path: string, body?: object) => {
    const r = await fetch(url + path, { method, headers: { authorization: `Bearer ${uid}`, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
    const reply = await r.text();
    if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${reply}`);
    return reply ? JSON.parse(reply) : undefined;
  };
  return Object.assign(s, { send, get: (path: string) => send('GET', path) });
}
const closed = (s: Session) => s.page.getByRole('dialog').waitFor({ state: 'detached' });
const fill = async (s: Session, values: Record<string, string>) => {
  for (const [id, v] of Object.entries(values)) await s.page.locator(id).fill(v);
};
const accountRow = (s: Session, name: string) => s.page.locator('#accounts-grid li, #accounts-grid [role="listitem"]').filter({ hasText: name }).first();
/** What the Accounts page shows, after loading it again. */
const shown = async (s: Session, name: string) => {
  await go(s.page, '/accounts');
  return text(accountRow(s, name));
};
async function addAccount(s: Session, name: string, balance: string) {
  await go(s.page, '/accounts');
  await s.page.locator('#add-account-btn').click();
  await fill(s, { '#account-name': name, '#account-balance': balance });
  await s.page.locator('#account-submit-btn').click();
  await closed(s);
}
async function addExpense(s: Session, amount: string, merchant: string) {
  await go(s.page, '/expenses');
  await s.page.locator('#add-expense-btn').click();
  await fill(s, { '#expense-amount': amount, '#expense-merchant': merchant });
  await s.page.locator('#expense-submit-btn').click();
  await closed(s);
}
async function choose(s: Session, item: RegExp, actions: RegExp) {
  await s.page.getByRole('button', { name: actions }).first().click();
  await s.page.getByRole('menuitem', { name: item }).click();
}
async function deleteItem(s: Session, actions: RegExp) {
  await choose(s, /^Delete/, actions);
  const q = s.page.getByRole('alertdialog');
  await q.getByRole('button', { name: 'Delete' }).click();
  await q.waitFor({ state: 'detached' });
}

describe('the web on the real API', () => {
  it('an expense is added, edited and deleted, and the account follows each time', async () => {
    const s = await signIn('expense');
    await addAccount(s, 'HDFC Bank', '5,000');
    expect(await shown(s, 'HDFC Bank')).toContain('₹5,000');

    await addExpense(s, '460.50', 'Corner shop');
    await s.page.getByText('Corner shop').first().waitFor();
    expect(await shown(s, 'HDFC Bank')).toContain('₹4,539.50');

    await go(s.page, '/expenses');
    await choose(s, /^Edit/, /^Actions for Corner shop/);
    await s.page.locator('#expense-amount').fill('500');
    await s.page.locator('#expense-submit-btn').click();
    await closed(s);
    expect(await shown(s, 'HDFC Bank')).toContain('₹4,500');

    await go(s.page, '/expenses');
    await deleteItem(s, /^Actions for Corner shop/);
    await expect.poll(() => s.page.getByText('Corner shop').count()).toBe(0);
    expect(await shown(s, 'HDFC Bank')).toContain('₹5,000');
    expect(s.errors).toEqual([]);
  });

  it('setting a balance keeps the transactions and moves the total', async () => {
    const s = await signIn('balance');
    await addAccount(s, 'HDFC Bank', '1000');
    await addExpense(s, '100', 'Corner shop');
    await go(s.page, '/accounts');
    await choose(s, /^Edit/, /^Actions for HDFC Bank/);
    expect(await s.page.locator('#account-balance').inputValue()).toBe('900');
    await s.page.locator('#account-balance').fill('12,340.75');
    await s.page.locator('#account-submit-btn').click();
    await closed(s);
    expect(await shown(s, 'HDFC Bank')).toContain('₹12,340.75');
    await addExpense(s, '40.75', 'Tea');
    expect(await shown(s, 'HDFC Bank')).toContain('₹12,300');
  });

  it('a repayment lowers what is left of a loan', async () => {
    const s = await signIn('loan');
    await go(s.page, '/loans');
    await s.page.locator('#add-loan-btn').click();
    await fill(s, { '#loan-principal': '10000', '#loan-name': 'Kiran' });
    await s.page.locator('#loan-submit-btn').click();
    await closed(s);
    const summary = () => text(s.page.getByRole('region', { name: 'Summary' }));
    await expect.poll(summary).toMatch(/^You owe ₹10,000 /);

    await s.page.getByRole('button', { name: /^Kiran/ }).click();
    await s.page.locator('#loan-details-record-btn').click();
    await s.page.locator('#repayment-amount').fill('2,500');
    // The reply is lost, and trying again must not take it off twice.
    s.api.on(/repayments$/, { lost: true }, 1);
    await s.page.locator('#repayment-submit-btn').click();
    await dialog(s.page).getByRole('alert').first().waitFor();
    await s.page.locator('#repayment-submit-btn').click();
    await s.page.locator('#repayment-submit-btn').waitFor({ state: 'detached' });
    await go(s.page, '/loans');
    expect(await summary()).toMatch(/^You owe ₹7,500 /);
    await go(s.page, '/dashboard');
    expect(await text(s.page.getByRole('link', { name: /^You owe/ }))).toBe('You owe ₹7,500');
    expect((await s.get('/loans'))[0].repayments).toHaveLength(1);
  });

  it('the page and the API agree on a loan with interest', async () => {
    const s = await signIn('interest');
    await s.send('POST', '/loans', {
      type: 'TAKEN', name: 'Car', principal: 700000, total: 861694.34, interestRate: 8.5, isEmi: true, tenureMonths: 60, emiStartDate: '2026-04-26', emiDayOfMonth: 26,
    });
    await go(s.page, '/loans');
    const { totalOwed } = await s.get('/loans/summary');
    const money = `₹${totalOwed.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
    expect(await text(s.page.getByRole('region', { name: 'Summary' }))).toContain(`You owe, with interest ${money}`);
    await go(s.page, '/dashboard');
    expect(await text(s.page.getByRole('link', { name: /^You owe/ }))).toBe(`You owe, with interest ${money}`);
  });

  it('a removed account comes back with its balance and transactions', async () => {
    const s = await signIn('restore');
    await addAccount(s, 'SBI 4124', '5000');
    await addExpense(s, '150', 'Corner shop');
    await go(s.page, '/accounts');
    await deleteItem(s, /^Actions for SBI 4124/);
    await expect.poll(() => s.page.getByText('SBI 4124', { exact: true }).count()).toBe(0);
    await s.page.locator('#restore-account-btn').click();
    await dialog(s.page).getByRole('button', { name: 'Restore SBI 4124' }).click();
    await closed(s);
    expect(await shown(s, 'SBI 4124')).toContain('₹4,850');
  });

  it('the start account is removed, an expense is added, and it still comes back whole', async () => {
    const s = await signIn('start');
    const [first] = await s.get('/accounts');
    await s.send('PATCH', `/accounts/${first.id}`, { name: 'SBI 4124', currentBalance: 5000 });
    await go(s.page, '/accounts');
    await deleteItem(s, /^Actions for SBI 4124/);
    await settled(s.page);
    await addExpense(s, '50', 'Corner shop');
    expect(await shown(s, 'Default Bank Account')).toContain('₹50');
    await s.page.locator('#restore-account-btn').click();
    await dialog(s.page).getByRole('button', { name: 'Restore SBI 4124' }).click();
    await closed(s);
    expect(await shown(s, 'SBI 4124')).toContain('₹5,000');
    const all = await s.get('/accounts');
    expect(all.map((a: any) => a.currentBalance).sort()).toEqual([-50, 5000]);
    expect((await s.get('/networth')).netWorth).toBe(4950);
  });

  it('money a 1.3.0 phone adds to a removed account is pointed out until it is restored', async () => {
    const s = await signIn('late');
    const [first] = await s.get('/accounts');
    await s.send('PATCH', `/accounts/${first.id}`, { name: 'SBI 4124', currentBalance: 5000 });
    await s.send('DELETE', `/accounts/${first.id}`);
    await s.send('POST', '/sync/expense/batch', {
      operations: [{ clientId: crypto.randomUUID(), operationType: 'CREATE', clientVersion: 1, payload: { amount: 50, category: 'Food', merchant: 'Corner shop', date: new Date().toISOString(), accountId: '' } }],
    });
    await go(s.page, '/expenses');
    await s.page.getByRole('button', { name: /^Corner shop/ }).first().click();
    await s.page.getByRole('link', { name: 'Restore the account' }).click();
    const note = s.page.getByText('1 transaction was added to SBI 4124 after it was removed');
    await note.waitFor();
    await s.page.locator('#restore-account-btn').click();
    await dialog(s.page).getByRole('button', { name: 'Restore SBI 4124' }).click();
    await note.waitFor({ state: 'detached' });
    expect(await shown(s, 'SBI 4124')).toContain('₹4,950');
  });

  it('a customer entry whose replies are lost twice is there once', async () => {
    const s = await signIn('entry');
    const party = await s.send('POST', '/parties', { name: 'Kiran Stores' });
    await go(s.page, `/customers/${party.id}`);
    await s.page.locator('#entry-gave-btn').click();
    const replies = ['lost', 'ok', 'lost'];
    s.api.on(/entries$/, () => (replies.shift() === 'lost' ? { lost: true } : undefined));
    for (const v of ['750', '760']) {
      await s.page.locator('#entry-amount').fill(v);
      await s.page.locator('#entry-submit-btn').click();
      await expect.poll(() => text(s.page.locator('#entry-submit-btn'))).toBe('Try again');
    }
    await s.page.locator('#entry-submit-btn').click();
    await closed(s);
    expect((await s.get(`/parties/${party.id}`)).entries.map((e: any) => e.amount)).toEqual([760]);
  });
});
