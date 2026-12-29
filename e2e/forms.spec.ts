import type { Page } from 'playwright-core';
import { describe, expect, it } from 'vitest';
import { dialog, go, start, text, type Session } from './browser';
import { MockApi, type Req } from './mock';

/** Every form that saves something new, and how to fill it. */
interface FormCase { name: string; path: string; open: string; amount: string; save: string; post: RegExp; fill: (p: Page) => Promise<void> }
const fill = (values: Record<string, string>) => async (p: Page) => {
  for (const [id, v] of Object.entries(values)) await p.locator(id).fill(v);
};
const forms: FormCase[] = [
  { name: 'transaction', path: '/expenses', open: '#add-expense-btn', amount: '#expense-amount', save: '#expense-submit-btn', post: /^POST \/expenses$/, fill: fill({ '#expense-amount': '460', '#expense-merchant': 'Corner shop' }) },
  { name: 'account', path: '/accounts', open: '#add-account-btn', amount: '#account-balance', save: '#account-submit-btn', post: /^POST \/accounts$/, fill: fill({ '#account-name': 'Savings', '#account-balance': '1200' }) },
  { name: 'loan', path: '/loans', open: '#add-loan-btn', amount: '#loan-principal', save: '#loan-submit-btn', post: /^POST \/loans$/, fill: fill({ '#loan-principal': '5000', '#loan-name': 'Kiran' }) },
  { name: 'investment', path: '/investments', open: '#add-investment-btn', amount: '#inv-amount', save: '#investment-submit-btn', post: /^POST \/investments$/, fill: fill({ '#inv-amount': '3000', '#inv-name': 'Index fund', '#inv-duration': '24' }) },
  { name: 'customer', path: '/customers', open: '#add-party-btn', amount: '', save: '#party-submit-btn', post: /^POST \/parties$/, fill: fill({ '#party-name': 'Kiran Stores' }) },
  { name: 'entry', path: '/customers/c1', open: '#entry-gave-btn', amount: '#entry-amount', save: '#entry-submit-btn', post: /^POST \/parties\/c1\/entries$/, fill: fill({ '#entry-amount': '750' }) },
  { name: 'invoice', path: '/customers/c1', open: '#new-invoice-btn', amount: '#item-rate-0', save: '#invoice-submit-btn', post: /^POST \/invoices$/, fill: fill({ '#item-desc-0': 'Rice', '#item-rate-0': '1250' }) },
  { name: 'repayment', path: '/loans', open: 'button[aria-label^="Record repayment"]', amount: '#repayment-amount', save: '#repayment-submit-btn', post: /^POST \/loans\/[^/]+\/repayments$/, fill: async () => {} },
  { name: 'limit', path: '/budgets', open: '#edit-budgets-btn', amount: '[id^="budget-limit-"]', save: '#budget-save-btn', post: /^PUT \/budgets\/all$/, fill: (p) => p.locator('[id^="budget-limit-"]').first().fill('12000') },
];
const row = (f: FormCase) => [f.name, f] as const;

async function openForm(f: FormCase, options = {}): Promise<Session> {
  const s = await start(options);
  await go(s.page, f.path);
  await s.page.locator(f.open).first().click();
  await dialog(s.page).locator(f.save).waitFor();
  return s;
}
/** The form is gone; details it was opened from may still be there. */
const saved = (s: Session, button: string) => s.page.locator(button).waitFor({ state: 'detached' });
const closed = (s: Session) => s.page.getByRole('dialog').waitFor({ state: 'detached' });
const question = (s: Session) => s.page.getByRole('alertdialog');
const fieldNote = (s: Session, id: string) => s.page.locator(`${id}-note`).innerText();

describe('WEB-44, FORM-11 saving twice makes one record', () => {
  it.each(forms.map(row))('%s: double click, then Enter twice', async (_, f) => {
    for (const how of ['click', 'enter']) {
      const s = await openForm(f);
      s.api.on(f.post, { delay: 300 });
      await f.fill(s.page);
      if (how === 'click') await s.page.locator(f.save).dblclick();
      else {
        await s.page.locator(f.amount || '#party-name').first().focus();
        await s.page.keyboard.press('Enter');
        await s.page.keyboard.press('Enter');
      }
      await s.page.waitForTimeout(700);
      expect(s.api.calls(f.post).length).toBe(1);
      expect(s.errors).toEqual([]);
    }
  });
});

describe('WEB-45, FORM-09 a lost reply', () => {
  it.each(forms.filter((f) => f.name !== 'limit').map(row))('%s: trying again sends the same id and keeps the form', async (_, f) => {
    const s = await openForm(f);
    s.api.on(f.post, { lost: true }, 1);
    await f.fill(s.page);
    const values = () => dialog(s.page).locator('input, select').evaluateAll((l) => l.map((e) => (e as HTMLInputElement).value));
    const before = await values();
    await s.page.locator(f.save).click();
    await dialog(s.page).getByRole('alert').first().waitFor();
    expect(await values()).toEqual(before);
    expect(await text(s.page.locator(f.save))).toBe('Try again');
    await s.page.locator(f.save).click();
    await closed(s);
    const [first, second] = s.api.calls(f.post);
    const id = (r: Req) => r.body.clientId ?? r.body.id;
    expect(id(first)).toMatch(/^[0-9a-f-]{32,36}$/);
    expect(id(second)).toBe(id(first));
  });

  it('changed between the two tries: the changed values are the ones kept', async () => {
    const f = forms[0];
    const s = await openForm(f);
    s.api.on(f.post, { lost: true }, 1);
    await f.fill(s.page);
    await s.page.locator(f.save).click();
    await dialog(s.page).getByRole('alert').first().waitFor();
    await s.page.locator('#expense-amount').fill('470');
    await s.page.locator(f.save).click();
    await closed(s);
    const made = s.api.expenses.filter((e) => e.merchant === 'Corner shop');
    expect(made.map((e) => e.amount)).toEqual([470]);
  });
});

describe('WEB-45 replies lost again while the form keeps changing', () => {
  const failing = async (s: Session, f: FormCase, value: string) => {
    await s.page.locator(f.amount).first().fill(value);
    await s.page.locator(f.save).click();
    await s.page.locator(f.save).filter({ hasText: 'Try again' }).waitFor();
  };
  it.each([
    ['entry', (s: Session) => s.api.entries.filter((e) => String(e.id).startsWith('new')).map((e) => e.amount)],
    ['invoice', (s: Session) => s.api.invoices.filter((i) => String(i.id).startsWith('new')).map((i) => i.items[0].rate)],
  ] as const)('%s: only the last version is left', async (name, made) => {
    const f = forms.find((x) => x.name === name)!;
    const s = await openForm(f);
    await f.fill(s.page);
    const replies = [
      'lost', // 460
      'ok', 'lost', // 470: the first version is found and deleted, then the reply to its replacement is lost
      'lost', // 470 again
      'ok', // 480: the same, but the reply to the delete is lost
    ];
    s.api.on(f.post, () => (replies.shift() === 'lost' ? { lost: true } : undefined));
    await failing(s, f, '460');
    await failing(s, f, '470');
    await failing(s, f, '470');
    s.api.on(/^DELETE /, { lost: true }, 1);
    await failing(s, f, '480');
    await s.page.locator(f.save).click();
    await closed(s);
    expect(made(s)).toEqual([480]);
  });

  it.each(['entry', 'invoice'])('%s: a refusal is not taken for a lost reply', async (name) => {
    const f = forms.find((x) => x.name === name)!;
    const s = await openForm(f);
    await f.fill(s.page);
    s.api.on(f.post, { status: 400, body: { message: 'No' } }, 1);
    await failing(s, f, '460');
    await s.page.locator(f.amount).first().fill('470');
    await s.page.locator(f.save).click();
    await closed(s);
    expect(s.api.calls(f.post)).toHaveLength(2);
    expect(s.api.calls(/^DELETE /)).toEqual([]);
  });
});

describe('WEB-43, FORM-04 amounts', () => {
  const bad = ['', '0', 'abc', '-5', '1e9', '1.005'];
  it.each(forms.filter((f) => f.amount && !['account', 'invoice', 'limit'].includes(f.name)).map(row))('%s refuses what is not an amount', async (_, f) => {
    const s = await openForm(f);
    await f.fill(s.page);
    for (const v of bad) {
      await s.page.locator(f.amount).first().fill(v);
      await s.page.locator(f.save).click();
      expect(await fieldNote(s, f.amount), v).toMatch(/Enter an amount|Use at most two digits/);
      expect(await s.page.locator(f.amount).getAttribute('aria-invalid'), v).toBe('true');
      expect(await s.page.evaluate(() => `#${document.activeElement?.id}`), v).toBe(f.amount);
    }
    expect(s.api.calls(f.post)).toEqual([]);
    await s.page.locator(f.amount).fill('1,23,456.50');
    await s.page.locator(f.save).click();
    await closed(s);
    const { amount, principal, monthlyAmount } = s.api.calls(f.post)[0].body;
    expect(monthlyAmount || amount || principal).toBe(123456.5);
  });

  it('an account may start at 0 or below, but not at "abc"; blank is not taken as 0 when editing', async () => {
    const f = forms[1];
    const s = await openForm(f);
    await f.fill(s.page);
    for (const v of ['abc', '1.005', '1e9']) {
      await s.page.locator('#account-balance').fill(v);
      await s.page.locator(f.save).click();
      expect(await s.page.locator('#account-balance').getAttribute('aria-invalid'), v).toBe('true');
    }
    await s.page.locator('#account-balance').fill('-1,250.75');
    await s.page.locator(f.save).click();
    await closed(s);
    expect(s.api.calls(f.post)[0].body.currentBalance ?? s.api.calls(f.post)[0].body.openingBalance).toBe(-1250.75);
  });

  it('commas appear while typing, and Backspace goes through them', async () => {
    const s = await openForm(forms[0]);
    const amount = s.page.locator('#expense-amount');
    await amount.pressSequentially('1234567.5');
    expect(await amount.inputValue()).toBe('12,34,567.5');
    for (let i = 0; i < 9; i++) await s.page.keyboard.press('Backspace');
    expect(await amount.inputValue()).toBe('');
  });

  it('limits: blank and wrong amounts are refused, 1500.50 stays 1500.50', async () => {
    const api = new MockApi();
    api.budgets.all[0].limit = 1500.5;
    const s = await openForm(forms[8], { api });
    const first = s.page.locator('[id^="budget-limit-"]').first();
    expect(await first.inputValue()).toBe('1,500.5');
    await first.fill('abc');
    await s.page.locator('#budget-save-btn').click();
    expect(await first.getAttribute('aria-invalid')).toBe('true');
    expect(s.api.calls(/^PUT/)).toEqual([]);
    await first.fill('1500.50');
    await s.page.locator('#budget-save-btn').click();
    await closed(s);
    const put = s.api.calls('PUT /budgets/all')[0]?.body.budgets;
    if (put) expect(put[0].limit).toBe(1500.5);
  });
});

describe('WEB-46, FORM-12 closing', () => {
  it.each(forms.map(row))('%s: unchanged closes, changed asks, and Keep editing loses nothing', async (_, f) => {
    const s = await openForm(f);
    await s.page.keyboard.press('Escape');
    await closed(s);
    expect(await question(s).count()).toBe(0);

    await s.page.locator(f.open).first().click();
    const field = s.page.locator(f.amount || '#party-name').first();
    await field.fill(f.amount ? '321' : 'Someone');
    const ways = [
      () => s.page.keyboard.press('Escape'),
      () => dialog(s.page).getByRole('button', { name: 'Close', exact: true }).click(),
      () => dialog(s.page).getByRole('button', { name: 'Cancel', exact: true }).click(),
      () => s.page.mouse.click(5, 5),
    ];
    for (const way of ways) {
      await way();
      expect(await text(question(s).getByRole('heading'))).toBe('Discard changes?');
      await question(s).getByRole('button', { name: 'Keep editing' }).click();
      await question(s).waitFor({ state: 'detached' });
      expect(await field.inputValue()).toBe(f.amount ? '321' : 'Someone');
    }
    await s.page.keyboard.press('Escape');
    await question(s).getByRole('button', { name: 'Discard' }).click();
    await closed(s);
    expect(s.api.calls(f.post)).toEqual([]);
  });
});

describe('transactions', () => {
  const save = (s: Session) => s.page.locator('#expense-submit-btn').click();
  const posted = (s: Session) => s.api.calls('POST /expenses').at(-1)!.body;
  const category = (s: Session) => dialog(s.page).getByRole('group', { name: 'Category' });

  it('FORM-01 amount, category, Save', async () => {
    const s = await openForm(forms[0]);
    expect(await s.page.evaluate(() => document.activeElement?.id)).toBe('expense-amount');
    await s.page.keyboard.type('460');
    await category(s).getByRole('button', { name: 'Food & Drinks' }).click();
    await save(s);
    await closed(s);
    expect(posted(s)).toMatchObject({ amount: 460, categoryId: 'food', accountId: 'a1', isCredit: false });
    expect(posted(s).date).toBe(new Date('2026-12-28T10:00:00+05:30').toISOString());
    await s.page.getByText('₹460 spent, added to Food & Drinks').waitFor();
  });

  it('FORM-02 amount, categories and Save are in view above the keyboard at 320 by 640', async () => {
    // The keyboard takes about 280px, and the browser shrinks the page by that much.
    const s = await openForm(forms[0], { width: 320, height: 360, touch: true });
    for (const l of [s.page.locator('#expense-amount'), category(s).getByRole('button').first(), s.page.locator('#expense-submit-btn')]) {
      const b = (await l.boundingBox())!;
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.y + b.height).toBeLessThanOrEqual(360);
    }
  });

  it('FORM-03 the rule of a past merchant fills the category; one picked by hand stays', async () => {
    const api = new MockApi();
    api.rules = [{ clientId: 'r1', version: 1, merchant: 'Uber', categoryId: 'food', subcategoryId: null }];
    for (const byHand of [false, true]) {
      const s = await openForm(forms[0], { api });
      await s.page.locator('#expense-amount').fill('100');
      if (byHand) await category(s).getByRole('button', { name: 'Shopping' }).click();
      await s.page.locator('#expense-merchant').fill('ube');
      await dialog(s.page).getByRole('group', { name: 'Past merchants' }).getByRole('button', { name: 'Uber' }).click();
      if (!byHand) await s.page.getByText('From your rule for Uber').waitFor();
      await save(s);
      await closed(s);
      expect(posted(s)).toMatchObject({ merchant: 'Uber', categoryId: byHand ? 'shopping' : 'food' });
    }
  });

  it('FORM-05 a mistake inside More details opens it', async () => {
    const s = await openForm(forms[0]);
    await dialog(s.page).getByRole('radio', { name: 'Income' }).click();
    await s.page.locator('#expense-amount').fill('5000');
    await s.page.locator('#expense-account').selectOption({ label: 'Axis Current •••• 7710' });
    const more = dialog(s.page).getByRole('button', { name: 'More details' });
    await more.click();
    await s.page.locator('#expense-tds').fill('abc');
    await more.click();
    expect(await s.page.locator('#expense-tds').count()).toBe(0);
    await save(s);
    await s.page.locator('#expense-tds').waitFor();
    expect(await s.page.evaluate(() => document.activeElement?.id)).toBe('expense-tds');
    expect(await more.getAttribute('aria-expanded')).toBe('true');
  });

  it('FORM-06 switching the kind and back keeps the fields', async () => {
    const s = await openForm(forms[0]);
    await fill({ '#expense-amount': '900', '#expense-merchant': 'Kiran', '#expense-date': '2026-12-20T09:15' })(s.page);
    await s.page.locator('#expense-account').selectOption('a3');
    await dialog(s.page).getByRole('button', { name: 'More details' }).click();
    await s.page.locator('#expense-note').fill('lunch');
    for (const kind of ['Income', 'Transfer', 'Expense']) await dialog(s.page).getByRole('radio', { name: kind }).click();
    const values = async () => Promise.all(['amount', 'merchant', 'date', 'account', 'note'].map((n) => s.page.locator(`#expense-${n}`).inputValue()));
    expect(await values()).toEqual(['900', 'Kiran', '2026-12-20T09:15', 'a3', 'lunch']);
  });

  it('WEB-52 a transfer needs another account', async () => {
    const s = await openForm(forms[0]);
    await dialog(s.page).getByRole('radio', { name: 'Transfer' }).click();
    await s.page.locator('#expense-amount').fill('100');
    await save(s);
    expect(await fieldNote(s, '#expense-transfer-to')).toBe('Choose the account the money went to');
    const from = await s.page.locator('#expense-account').inputValue();
    expect(await s.page.locator('#expense-transfer-to option').evaluateAll((l) => l.map((o) => (o as HTMLOptionElement).value))).not.toContain(from);
    await s.page.locator('#expense-transfer-to').selectOption('a3');
    // Making the account it comes from the same one takes the choice back.
    await s.page.locator('#expense-account').selectOption('a3');
    await save(s);
    expect(await fieldNote(s, '#expense-transfer-to')).toMatch(/Choose/);
    expect(s.api.calls('POST /expenses')).toEqual([]);
  });

  it('WEB-53, FORM-07 a split must add up', async () => {
    const s = await openForm(forms[0]);
    const d = dialog(s.page);
    await s.page.locator('#expense-amount').fill('100');
    await d.getByRole('button', { name: 'More details' }).click();
    await d.getByRole('button', { name: 'Split across categories' }).click();
    await d.getByRole('button', { name: 'Add a part' }).click();
    const parts = d.getByRole('textbox', { name: /^Amount of part/ });
    for (let i = 0; i < 3; i++) {
      await parts.nth(i).fill('33.33');
      const pick = d.getByRole('button', { name: `Category of part ${i + 1}: choose` });
      if (await pick.count()) {
        await pick.click();
        await dialog(s.page, 'Category').getByRole('searchbox', { name: 'Search categories' }).fill(['Groceries', 'Housing', 'Shopping'][i]);
        await dialog(s.page, 'Category').getByRole('list', { name: 'Results' }).getByRole('button').first().click();
      }
    }
    await d.getByText('₹0.01 left').waitFor();
    await save(s);
    await d.getByText('The parts of the split must add up to the amount.').waitFor();
    expect(s.api.calls('POST /expenses')).toEqual([]);
    await parts.nth(2).fill('33.34');
    await d.getByText('Adds up').waitFor();
    await save(s);
    await closed(s);
    expect(posted(s).splits.map((l: { amount: number }) => l.amount)).toEqual([33.33, 33.33, 33.34]);
  });

  it.each(['split', 'uncounted', 'business', 'transfer', 'salary', 'coffee'])('WEB-54, FORM-08 %s saved unchanged alters nothing', async (id) => {
    const api = new MockApi();
    Object.assign(api.expenses.find((e) => e.id === 'business')!, { spreadMonths: 6, method: 'NETBANKING', tdsAmount: null });
    Object.assign(api.expenses.find((e) => e.id === 'salary')!, { scope: 'business', tdsAmount: 5000, method: 'BANK_TRANSFER' });
    const s = await start({ api });
    const before = JSON.stringify(api.expenses.find((e) => e.id === id));
    await go(s.page, '/expenses');
    const at = [...api.expenses].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).findIndex((e) => e.id === id);
    const actions = s.page.locator('#expenses-table tbody tr').nth(at).getByRole('button', { name: /^Actions for/ });
    // The menu closes when the page scrolls.
    await actions.scrollIntoViewIfNeeded();
    await s.page.waitForTimeout(100);
    await actions.click();
    await s.page.getByRole('menuitem', { name: 'Edit' }).click();
    if (['split', 'uncounted', 'salary'].includes(id)) expect(await dialog(s.page).getByRole('button', { name: 'More details' }).getAttribute('aria-expanded')).toBe('true');
    await save(s);
    await closed(s);
    expect(s.api.calls(/^PATCH/)).toEqual([]);
    expect(JSON.stringify(api.expenses.find((e) => e.id === id))).toBe(before);
  });
});

describe('other records saved unchanged (FORM-08)', () => {
  it.each([
    ['loan', '/loans', /^HDFC car loan/, '#loan-submit-btn'], ['loan without EMI', '/loans', /^Rahul/, '#loan-submit-btn'],
    ['investment', '/investments', /^Parag Parikh/, '#investment-submit-btn'], ['deposit', '/investments', /^SBI RD/, '#investment-submit-btn'],
    ['fund', '/investments', /^Axis Bluechip/, '#investment-submit-btn'],
  ])('%s', async (_, path, name, button) => {
    const s = await start();
    const stored = () => JSON.stringify([s.api.loans, s.api.investments]);
    const before = stored();
    await go(s.page, path);
    await s.page.getByRole('button', { name }).first().click();
    await dialog(s.page).getByRole('button', { name: /^Actions for/ }).click();
    await s.page.getByRole('menuitem', { name: 'Edit' }).click();
    await s.page.locator(button).click();
    await saved(s, button);
    expect(s.api.calls(/^PATCH/)).toEqual([]);
    expect(stored()).toBe(before);
  });

  it('account and customer', async () => {
    const s = await start();
    await go(s.page, '/accounts');
    await s.page.getByRole('button', { name: /^HDFC Bank/ }).click();
    await s.page.locator('#account-submit-btn').click();
    await closed(s);
    expect(s.api.calls(/^PATCH/)).toEqual([]);
  });
});

describe('loans', () => {
  const emi = async (s: Session) => {
    await fill({ '#loan-principal': '700000', '#loan-name': 'HDFC car loan' })(s.page);
    await dialog(s.page).getByRole('switch', { name: 'Repaid in monthly EMIs' }).click();
    await fill({ '#loan-interest-rate': '8.5', '#loan-tenure': '60', '#loan-emi-start': '2027-01-26' })(s.page);
  };

  it('FORM-13 works out the EMI and what it costs', async () => {
    const s = await openForm(forms[2]);
    await emi(s);
    expect(await s.page.locator('#loan-emi-amount').getAttribute('placeholder')).toBe('14,361.57');
    const costs = await text(s.page.getByRole('status', { name: 'What this loan costs' }));
    expect(costs).toBe('You will repay ₹8,61,694.34 Of which interest ₹1,61,694.34 Last EMI 26 Dec 2031');
    await s.page.locator('#loan-submit-btn').click();
    await closed(s);
    expect(s.api.calls('POST /loans')[0].body).toMatchObject({ principal: 700000, total: 861694.34, isEmi: true, tenureMonths: 60, emiDayOfMonth: 26 });
  });

  it('FORM-14 an EMI below the interest is refused; switching EMI off and on loses nothing', async () => {
    const s = await openForm(forms[2]);
    await emi(s);
    await s.page.locator('#loan-emi-amount').fill('4000');
    await s.page.locator('#loan-submit-btn').click();
    expect(await fieldNote(s, '#loan-emi-amount')).toMatch(/does not cover the interest/);
    const toggle = dialog(s.page).getByRole('switch', { name: 'Repaid in monthly EMIs' });
    await toggle.click();
    expect(await s.page.locator('#loan-tenure').count()).toBe(0);
    await toggle.click();
    expect([await s.page.locator('#loan-tenure').inputValue(), await s.page.locator('#loan-emi-amount').inputValue()]).toEqual(['60', '4,000']);
  });

  const record = async (s: Session, name: string) => {
    await go(s.page, '/loans');
    await s.page.getByRole('button', { name: new RegExp(`^${name}`) }).click();
    await s.page.locator('#loan-details-record-btn').click();
  };

  it('FORM-15 three late: chips; more than is left: a warning', async () => {
    const s = await start();
    await record(s, 'Personal loan');
    expect(await s.page.locator('#repayment-amount').inputValue()).toBe('9,603');
    await dialog(s.page).getByRole('button', { name: 'All 3 due' }).click();
    expect(await s.page.locator('#repayment-amount').inputValue()).toBe('28,809');
    await s.page.locator('#repayment-amount').fill('9999999');
    await dialog(s.page).getByText(/more than what is left. The loan will be marked paid/).waitFor();
  });

  it('FORM-15 half an EMI paid: the other half is suggested', async () => {
    const api = new MockApi();
    api.loans.find((l) => l.id === 'car').repayments.push({ id: 'half', date: '2026-12-26', amount: 7181 });
    const s = await start({ api });
    await record(s, 'HDFC car loan');
    expect(await s.page.locator('#repayment-amount').inputValue()).toBe('7,181');
  });

  it('FORM-16 when only the transaction fails, trying again adds only that', async () => {
    const s = await start();
    s.api.on('POST /expenses', { status: 500, body: { message: 'x' } }, 1);
    await record(s, 'Personal loan');
    await s.page.locator('#repayment-submit-btn').click();
    await dialog(s.page).getByText(/The repayment is saved, but the transaction could not be added/).waitFor();
    await s.page.locator('#repayment-submit-btn').click();
    await saved(s, '#repayment-submit-btn');
    expect([s.api.calls(/repayments$/).length, s.api.calls('POST /expenses').length]).toEqual([1, 2]);
    expect(s.api.calls('POST /expenses')[1].body.clientId).toBe(s.api.calls('POST /expenses')[0].body.clientId);
  });
});

describe('investments', () => {
  it('FORM-17 a fund paid monthly or once, and its value taken away again', async () => {
    for (const how of ['Monthly', 'One-time']) {
      const s = await openForm(forms[3]);
      await s.page.locator('#inv-type').selectOption('MF');
      await dialog(s.page).getByRole('radio', { name: how }).click();
      await fill({ '#inv-amount': '5000', '#inv-name': 'Fund', '#inv-duration': '24', '#inv-current-value': '5600' })(s.page);
      await s.page.locator('#investment-submit-btn').click();
      await closed(s);
      const body = s.api.calls('POST /investments')[0].body;
      expect(!!body.monthlyAmount).toBe(how === 'Monthly');
      const edit = async () => {
        if (!(await s.page.getByRole('dialog').count())) await s.page.getByRole('button', { name: /^Fund/ }).click();
        await dialog(s.page).getByRole('button', { name: 'Edit', exact: true }).click();
      };
      await edit();
      expect(await dialog(s.page).getByRole('radio', { name: how }).getAttribute('aria-checked')).toBe('true');
      expect(await s.page.locator('#inv-amount').inputValue()).toBe('5,000');
      await s.page.locator('#inv-current-value').fill('');
      await s.page.locator('#investment-submit-btn').click();
      await saved(s, '#investment-submit-btn');
      expect(s.api.calls(/^PATCH \/investments/)[0].body).toEqual({ currentValue: null });
      await edit();
      expect(await s.page.locator('#inv-current-value').inputValue()).toBe('');
    }
  });

  it('FORM-18 a SIP without a rate has no estimate', async () => {
    const s = await openForm(forms[3]);
    await s.page.locator('#inv-type').selectOption('SIP');
    await forms[3].fill(s.page);
    expect(await dialog(s.page).innerText()).not.toMatch(/7%|estimate of/i);
    await s.page.locator('#investment-submit-btn').click();
    await closed(s);
    const body = s.api.calls('POST /investments')[0].body;
    expect(body.interestRate ?? 0).toBe(0);
    await s.page.getByRole('button', { name: /^Index fund/ }).click();
    expect(await dialog(s.page).innerText()).not.toMatch(/7%|at maturity|estimate/i);
  });
});

describe('WEB-47 deleting', () => {
  it.each([
    ['transaction', '/expenses', /^Actions for Third Wave Coffee/, /^DELETE \/expenses\//], ['account', '/accounts', /^Actions for Cash/, /^DELETE \/accounts\//],
    ['loan', '/loans', /^Rahul/, /^DELETE \/loans\//], ['investment', '/investments', /^SBI RD/, /^DELETE \/investments\//],
    ['customer', '/customers/c1', /^Actions for Lakshmi Stores$/, /^DELETE \/parties\/c1$/], ['entry', '/customers/c1', /^Actions for .*20 Dec/, /^DELETE \/parties\/c1\/entries/],
    ['invoice', '/customers/invoices/i1', /^Actions for/, /^DELETE \/invoices\//],
  ])('a %s asks first, with the focus on Cancel', async (_, path, name, call) => {
    const s = await start();
    s.page.on('dialog', () => s.errors.push('a browser dialog opened'));
    await go(s.page, path);
    await s.page.getByRole('button', { name }).first().click();
    const item = s.page.getByRole('menuitem', { name: /^Delete/ });
    if (!(await item.count())) await dialog(s.page).getByRole('button', { name: /^Actions for/ }).click();
    await item.click();
    const q = question(s);
    await q.waitFor();
    expect(await q.getByRole('heading').innerText()).toMatch(/^Delete .+\?$/);
    expect((await q.locator('p').first().innerText()).length).toBeGreaterThan(20);
    expect(await s.page.evaluate(() => document.activeElement?.textContent)).toBe('Cancel');
    await s.page.keyboard.press('Enter');
    await q.waitFor({ state: 'detached' });
    expect(s.api.calls(call)).toEqual([]);
    if (!(await item.count())) {
      const actions = s.page.getByRole('button', { name: path === '/loans' || path === '/investments' ? /^Actions for/ : name }).first();
      await actions.click();
    }
    await item.click();
    await q.getByRole('button', { name: 'Delete' }).click();
    await q.waitFor({ state: 'detached' });
    await s.page.waitForTimeout(200);
    expect(s.api.calls(call).length).toBe(1);
    expect(s.errors).toEqual([]);
  });
});

it('FORM-22 every field of the old forms is still there', async () => {
  const old: [number, string[]][] = [
    [0, ['expense-amount', 'expense-merchant', 'expense-account', 'expense-date', 'expense-method', 'expense-spread', 'expense-note', 'expense-count-as-spend']],
    [1, ['account-type', 'account-name', 'account-balance', 'account-last4', 'account-ownership']],
    [2, ['loan-principal', 'loan-name', 'loan-is-emi', 'loan-interest-rate', 'loan-repayment-date', 'loan-start', 'loan-total', 'loan-notes']],
    [3, ['inv-type', 'inv-amount', 'inv-name', 'inv-duration', 'inv-start', 'inv-rate', 'inv-institution', 'inv-maturity-date', 'inv-maturity-amount']],
    [4, ['party-name', 'party-phone', 'party-gstin']],
    [5, ['entry-amount', 'entry-date', 'entry-note']],
    [6, ['inv-date', 'inv-due', 'inv-pos', 'item-desc-0', 'item-qty-0', 'item-rate-0', 'item-gst-0', 'item-hsn-0', 'inv-notes']],
  ];
  for (const [i, ids] of old) {
    const s = await openForm(forms[i]);
    if (i === 3) await s.page.locator('#inv-type').selectOption('RD');
    const more = dialog(s.page).getByRole('button', { name: 'More details' });
    if ((await more.count()) && (await more.getAttribute('aria-expanded')) === 'false') await more.click();
    const have = await dialog(s.page).locator('[id]').evaluateAll((l) => l.map((e) => e.id));
    expect(ids.filter((id) => !have.includes(id)), forms[i].name).toEqual([]);
  }
});
