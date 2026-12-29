import { describe, expect, it } from 'vitest';
import { SYSTEM_CATEGORIES } from '@/lib/categories.generated';
import { dialog, go, overflow, settled, start, text, type Session } from './browser';
import { budgets, expense, investments, loans } from './data';
import { MockApi } from './mock';

const many = (n: number, over: (i: number) => object = () => ({})) =>
  Array.from({ length: n }, (_, i) => expense({ id: `m${String(i).padStart(4, '0')}`, merchant: `Shop ${i}`, date: '2026-12-10T06:30:00.000Z', ...over(i) }));
const table = (s: Session) => s.page.locator('#expenses-table tbody tr');
async function toTheEnd(s: Session) {
  const more = s.page.locator('#load-more-btn');
  while (await more.count()) {
    const n = await table(s).count();
    await more.click();
    await s.page.waitForFunction((k) => document.querySelectorAll('#expenses-table tbody tr').length > k || !document.querySelector('#load-more-btn'), n);
  }
}
const names = (s: Session) => table(s).evaluateAll((rows) => rows.map((r) => r.querySelector('.truncate')!.textContent!));

describe('long lists', () => {
  it('WEB-48 130 transactions with the same time: all once', async () => {
    const api = new MockApi();
    api.expenses = many(130);
    const s = await start({ api });
    await go(s.page, '/expenses');
    await toTheEnd(s);
    const seen = await names(s);
    expect([seen.length, new Set(seen).size]).toEqual([130, 130]);
  });

  it('WEB-49, WEB-50 a search with 120 results and every filter on', async () => {
    const api = new MockApi();
    api.expenses = [
      ...many(120, (i) => ({ merchant: `Tea ${i}`, categoryId: 'food', source: 'SMS', needsReview: true })),
      ...many(30, (i) => ({ id: `z${i}`, merchant: `Tea other ${i}`, categoryId: i % 2 ? 'food' : 'shopping', source: i % 3 ? 'SMS' : 'MANUAL', needsReview: false })),
    ];
    const s = await start({ api });
    await go(s.page, '/expenses');
    await s.page.locator('#expense-filter-search').fill('tea');
    await s.page.getByText('Results for "tea" in all months').waitFor();
    await settled(s.page);
    await s.page.locator('#expense-filter-category').selectOption('food');
    await s.page.locator('#expense-filter-source').selectOption('SMS');
    await s.page.locator('#expense-filter-review').click();
    await settled(s.page);
    await toTheEnd(s);
    const seen = await names(s);
    expect([seen.length, new Set(seen).size, seen.filter((n) => n.includes('other')).length]).toEqual([120, 120, 0]);
    expect(s.api.calls('GET /expenses').at(-1)!.query).toMatchObject({ q: 'tea', categoryId: 'food', source: 'SMS', needsReview: 'true', cursor: expect.any(String) });
  });

  it('WEB-51 approve all, with one failing', async () => {
    const api = new MockApi();
    api.expenses = many(7, () => ({ needsReview: true }));
    const s = await start({ api });
    s.api.on('PATCH /expenses/m0003', { status: 500, body: { message: 'x' } });
    await go(s.page, '/expenses');
    await s.page.locator('#expense-filter-review').click();
    await s.page.locator('#approve-all-btn').click();
    await s.page.getByRole('alertdialog').getByRole('button', { name: 'Approve' }).click();
    await s.page.getByText('6 of 7 approved. 1 could not be saved. Try again.').waitFor();
    await settled(s.page);
    expect(await names(s)).toEqual(['Shop 3']);
  });

  it('WEB-55 40 accounts, 60 categories and 200 loans', async () => {
    const api = new MockApi();
    api.accounts = Array.from({ length: 40 }, (_, i) => ({ ...api.accounts[0], id: `a${i}`, name: `Account ${i}` }));
    api.loans = Array.from({ length: 200 }, (_, i) => ({ ...loans()[i % 4], id: `l${i}`, name: `Loan ${i}` }));
    const s = await start({ api, width: 390, height: 700, touch: true });
    s.api.on('GET /categories', { body: { categories: [...SYSTEM_CATEGORIES.map((c) => ({ ...c, isSystem: true, isHidden: false })), ...Array.from({ length: 60 }, (_, i) => ({ id: `c${i}`, name: `Custom ${i}`, color: '#336699', icon: 'tag', kind: 'expense', parentId: null, isSystem: false, isHidden: false }))] } });
    await go(s.page, '/loans');
    const t = Date.now();
    await s.page.getByRole('button', { name: /^Loan 150,/ }).scrollIntoViewIfNeeded();
    await s.page.getByRole('button', { name: /^Loan 150,/ }).click({ position: { x: 40, y: 20 } });
    await dialog(s.page).waitFor();
    expect(Date.now() - t).toBeLessThan(2500);
    await go(s.page, '/expenses');
    await s.page.locator('#add-expense-btn').click();
    expect(await s.page.locator('#expense-account option').count()).toBe(40);
    await s.page.locator('#expense-category-all').click();
    const body = dialog(s.page, 'Category').locator('[data-body]');
    expect(await body.evaluate((e) => e.scrollHeight > e.clientHeight)).toBe(true);
    expect(await overflow(s.page)).toBeLessThanOrEqual(0);
  });

  it('WEB-56 the reason a reminder is not possible is text', async () => {
    const s = await start();
    for (const [id, reason] of [['c2', /phone|mobile/i], ['c4', /nothing|settled|due/i]] as const) {
      await go(s.page, `/customers/${id}`);
      expect(await s.page.locator('#remind-btn').isDisabled()).toBe(true);
      expect(await text(s.page.locator('#remind-why'))).toMatch(reason);
      expect(await s.page.locator('#remind-btn').getAttribute('aria-describedby')).toBe('remind-why');
    }
  });
});

describe('transaction rows and details', () => {
  const rowOf = (s: Session, name: RegExp) => s.page.getByRole('button', { name });

  it('ALL-02, CARD-10, CARD-13 signs, colours and one tag per row', async () => {
    const api = new MockApi();
    Object.assign(api.expenses.find((e) => e.id === 'split')!, { needsReview: true, scope: 'business' });
    const s = await start({ api, width: 390, height: 800, touch: true });
    await go(s.page, '/expenses');
    const look = async (name: RegExp) => {
      const amount = rowOf(s, name).locator('.tnum').first();
      return [await amount.innerText(), await amount.evaluate((e) => [getComputedStyle(e).color, getComputedStyle(e).textDecorationLine])].flat();
    };
    expect(await look(/^Third Wave Coffee.*460/)).toEqual(['₹460', 'rgb(13, 27, 62)', 'none']);
    expect(await look(/^Acme Labs/)).toEqual(['+₹95,000', 'rgb(26, 122, 74)', 'none']);
    expect(await look(/^HDFC Bank to Cash/)).toEqual(['₹5,000', 'rgb(91, 100, 128)', 'none']);
    expect(await look(/^Myntra/)).toEqual(['₹2,499', 'rgb(91, 100, 128)', 'none']);
    const split = rowOf(s, /^Reliance Smart/);
    expect((await split.innerText()).match(/To review|Business|Split in 2/g)).toEqual(['To review']);
    await split.click();
    const d = await dialog(s.page).innerText();
    for (const t of ['Looks right', 'Split in 2', 'Business']) expect(d).toContain(t);
    await s.page.keyboard.press('Escape');
    await rowOf(s, /^HDFC Bank to Cash/).click();
    expect(await dialog(s.page).getByRole('switch').count()).toBe(0);
    expect(await dialog(s.page).getByRole('group', { name: 'Category' }).count()).toBe(0);
  });

  it('CARD-05 each card reads as one sentence', async () => {
    const s = await start({ width: 390, touch: true });
    const label = (l: ReturnType<typeof rowOf>) => l.first().getAttribute('aria-label');
    await go(s.page, '/expenses');
    expect(await label(rowOf(s, /^BigBasket/))).toBe('BigBasket, Groceries, spent ₹1,846.50, to review, 28 December, HDFC Bank');
    await go(s.page, '/loans');
    expect(await label(rowOf(s, /^HDFC car loan/))).toBe('HDFC car loan, you owe ₹5,74,448.11, 20 of 60 EMIs paid, EMI ₹14,362, overdue by 2 days');
    expect(await label(rowOf(s, /^Record repayment: HDFC car loan/))).toBeTruthy();
    await go(s.page, '/investments');
    expect(await label(rowOf(s, /^Parag Parikh/))).toMatch(/^Parag Parikh Flexi Cap, SIP, current value ₹2,26,400, month 21 of 120/);
    await go(s.page, '/budgets');
    expect(await label(rowOf(s, /^Transport/))).toBe('Transport, ₹1,150 over, ₹9,150 of ₹8,000 used');
  });

  it('CARD-06 the details give the focus back and keep the place in the list', async () => {
    const api = new MockApi();
    api.expenses = many(45);
    for (const [width, touch] of [[390, true], [1280, false]] as const) {
      const s = await start({ api, width, height: 700, touch });
      await go(s.page, '/expenses');
      const row = rowOf(s, /^Shop 5,/);
      await row.focus();
      const y = await s.page.evaluate(() => scrollY);
      expect(y).toBeGreaterThan(0);
      await s.page.keyboard.press('Enter');
      const close = s.page.getByRole('button', { name: 'Close', exact: true });
      await close.waitFor();
      expect(await row.evaluate((e) => e === document.activeElement)).toBe(false);
      await s.page.keyboard.press('Escape');
      await close.waitFor({ state: 'detached' });
      expect(await row.evaluate((e) => e === document.activeElement)).toBe(true);
      expect(Math.abs((await s.page.evaluate(() => scrollY)) - y)).toBeLessThan(5);
    }
  });

  it('CARD-11 a category chip saves at once and Undo puts everything back', async () => {
    const s = await start();
    await go(s.page, '/expenses');
    const before = JSON.stringify(s.api.expenses.find((e) => e.id === 'review'));
    await rowOf(s, /^BigBasket/).first().click();
    const chips = s.page.getByRole('complementary').getByRole('group', { name: 'Category' }).getByRole('button');
    await chips.nth(1).click();
    const undo = s.page.locator('[data-toast-action]');
    await undo.waitFor();
    const now = s.api.expenses.find((e) => e.id === 'review')!;
    expect([now.categoryId === 'groceries', now.needsReview]).toEqual([false, false]);
    expect(s.api.rules.length).toBe(1);
    await undo.click();
    await s.page.getByText('Change undone').waitFor();
    const { subcategoryId: _a, ...back } = JSON.parse(JSON.stringify(s.api.expenses.find((e) => e.id === 'review')));
    const { subcategoryId: _b, ...was } = JSON.parse(before);
    expect(back).toEqual(was);
    expect(s.api.rules.filter((r) => r.categoryId !== 'groceries')).toEqual([]);
    void [_a, _b];
  });

  it('CARD-12 asks about the others only when there are some; no rule without a merchant', async () => {
    const api = new MockApi();
    api.expenses = [
      expense({ id: 'one', merchant: 'Solo', date: '2026-12-20T06:00:00Z' }), expense({ id: 'none', merchant: '', note: 'Loose change', date: '2026-12-19T06:00:00Z' }),
      ...many(4, () => ({ merchant: 'Chai Point' })), expense({ id: 'last', categoryId: 'shopping', category: 'Shopping', merchant: 'Mall', date: '2026-12-01T06:00:00Z' }),
    ];
    const s = await start({ api });
    await go(s.page, '/expenses');
    const panel = s.page.getByRole('complementary').filter({ has: s.page.getByRole('button', { name: 'Close', exact: true }) });
    const move = async (name: RegExp) => {
      await rowOf(s, name).first().click();
      await panel.getByRole('group', { name: 'Category' }).getByRole('button', { name: 'Shopping' }).click();
      await s.page.locator('[data-toast-action]').waitFor();
      await s.page.waitForTimeout(300);
    };
    await move(/^Solo/);
    expect(await panel.getByRole('button', { name: 'Move all' }).count()).toBe(0);
    expect(s.api.rules.length).toBe(1);
    await move(/^Loose change/);
    expect(s.api.rules.length).toBe(1);
    await move(/^Chai Point/);
    await panel.getByText('Move your 3 other Chai Point payments too?').waitFor();
    await panel.getByRole('button', { name: 'Move all' }).click();
    await s.page.getByText('3 payments moved to Shopping').waitFor();
    expect(s.api.expenses.filter((e) => e.merchant === 'Chai Point').every((e) => e.categoryId === 'shopping')).toBe(true);
  });

  it('CARD-15 "Count as spending" off: grey, "Not counted", and the total drops', async () => {
    const s = await start();
    await go(s.page, '/expenses');
    const total = () => s.page.getByRole('region', { name: 'Month' }).locator('.tnum').first().innerText();
    const before = await total();
    await rowOf(s, /^House rent/).first().click();
    await s.page.getByRole('switch', { name: 'Count as spending' }).click();
    await s.page.getByRole('row', { name: /House rent.*Not counted/ }).waitFor();
    await s.page.waitForFunction((b) => document.querySelector('[aria-label="Month"] .tnum')?.textContent !== b, before);
    const n = (t: string) => Number(t.replace(/[₹,]/g, ''));
    expect(n(before) - n(await total())).toBeCloseTo(28000, 2);
  });
});

it('names stay readable beside the open panel, and a phone shows the whole date and time', async () => {
  const s = await start();
  await go(s.page, '/expenses');
  await s.page.getByRole('button', { name: /^BigBasket/ }).first().click();
  await s.page.getByRole('button', { name: 'Close', exact: true }).waitFor();
  const cut = await table(s).evaluateAll((rows) => rows.map((r) => r.querySelector<HTMLElement>('.truncate')!).filter((n) => n.scrollWidth > n.clientWidth && n.textContent!.length < 18).map((n) => n.textContent));
  expect(cut).toEqual([]);
  const phone = await start({ width: 390, touch: true });
  await go(phone.page, '/expenses');
  await phone.page.locator('#add-expense-btn').click();
  expect((await phone.page.locator('#expense-date').boundingBox())!.width).toBeGreaterThan(210);
});

describe('restoring a removed account', () => {
  const open = async (s: Session) => {
    await go(s.page, '/accounts');
    await s.page.locator('#restore-account-btn').click();
  };
  const button = (s: Session) => dialog(s.page).getByRole('button', { name: 'Restore SBI Savings' });

  it('asks the API once and shows the account again', async () => {
    const s = await start();
    s.api.on(/restore$/, { delay: 300 });
    await open(s);
    await dialog(s.page).getByText('Removed 28 Dec, 12 transactions').waitFor();
    await button(s).dblclick();
    await s.page.getByText('SBI Savings restored with 12 transactions').waitFor();
    await s.page.getByRole('dialog').waitFor({ state: 'detached' });
    await s.page.getByRole('button', { name: /^SBI Savings,/ }).waitFor();
    expect(s.api.calls(/restore$/).length).toBe(1);
  });

  it('a failure is said in place and can be tried again; an older API or an empty list is no dead end', async () => {
    const s = await start();
    s.api.on(/restore$/, { status: 500, body: { message: 'x' } }, 1);
    await open(s);
    await button(s).click();
    await dialog(s.page).getByRole('alert').waitFor();
    await button(s).click();
    await s.page.getByRole('dialog').waitFor({ state: 'detached' });
    await s.page.locator('#restore-account-btn').click();
    await dialog(s.page).getByText('No removed accounts.').waitFor();
    await s.page.keyboard.press('Escape');
    s.api.on('GET /accounts/removed', { status: 404, body: { statusCode: 404, message: 'Account not found' } }, 1);
    await s.page.locator('#restore-account-btn').click();
    await dialog(s.page).getByRole('button', { name: 'Try again' }).waitFor();
  });
});

describe('money on a removed account', () => {
  const orphan = (s: Session, over: object = {}) => {
    s.api.expenses.unshift(expense({ id: 'orphan', merchant: 'Corner shop', amount: 50, accountId: 'default_bank', ...over }));
  };

  it('is said on Accounts, and the note goes after a restore', async () => {
    const s = await start();
    s.api.removed[0].recordedSince = 2;
    await go(s.page, '/accounts');
    const note = s.page.getByText('2 transactions were added to SBI Savings after it was removed, so no balance includes them.');
    await note.waitFor();
    await s.page.locator('#restore-account-btn').click();
    await dialog(s.page).getByRole('button', { name: 'Restore SBI Savings' }).click();
    await note.waitFor({ state: 'detached' });
    // Nothing is said about an account with nothing new on it, or by an older server.
    const quiet = await start();
    await go(quiet.page, '/accounts');
    expect(await quiet.page.getByText('after it was removed').count()).toBe(0);
  });

  it.each([1280, 390])('is said on the transaction, with a way to restore, at %i px', async (width) => {
    const s = await start({ width, touch: width < 768 });
    orphan(s);
    await go(s.page, '/expenses');
    const row = s.page.getByRole('button', { name: /^Corner shop/ }).first();
    if (width < 768) expect(await row.getAttribute('aria-label')).toContain('Removed account');
    await row.click();
    await s.page.getByText('Its account was removed, so no balance includes this amount.').waitFor();
    await s.page.getByRole('link', { name: 'Restore the account' }).click();
    await s.page.locator('#restore-account-btn').waitFor();
  });

  it('is also said when no account is left, but not while the accounts are missing', async () => {
    const s = await start();
    orphan(s);
    s.api.accounts = [];
    await go(s.page, '/expenses');
    await s.page.getByRole('button', { name: /^Corner shop/ }).first().click();
    await s.page.getByText('Its account was removed').waitFor();
    const failed = await start();
    orphan(failed);
    failed.api.on('GET /accounts', { status: 500, body: { message: 'x' } });
    await go(failed.page, '/expenses');
    await failed.page.getByRole('button', { name: /^Corner shop/ }).first().click();
    await failed.page.getByRole('button', { name: 'Edit', exact: true }).waitFor();
    expect(await failed.page.getByText(/removed/i).count()).toBe(0);
  });
});

describe('loans and investments', () => {
  it('CARD-20, CARD-21, CARD-22, CARD-25 loan cards', async () => {
    const s = await start({ width: 390, touch: true });
    await go(s.page, '/loans');
    const card = (n: string) => s.page.locator('li.card').filter({ hasText: n }).first();
    const t = async (n: string) => text(card(n));
    expect(await t('HDFC car loan')).toMatch(/20 of 60 EMIs paid ₹5,74,448.11 left ₹2,87,240 paid of ₹8,61,688.11 Overdue by 2 days EMI ₹14,362 Record repayment/);
    expect(await t('Personal loan')).toMatch(/3 EMIs due since 5 Oct ₹28,809 in all/);
    expect(await card('Personal loan').getByRole('progressbar', { includeHidden: true }).count()).toBe(0);
    expect(await card('Meera').getByRole('button', { name: /^Record/ }).count()).toBe(1);
    expect(await card('Arjun').getByRole('button', { name: /^Record/ }).count()).toBe(0);
    expect(await t('Priya')).toContain('No due date');
    expect(await t('Rahul')).toMatch(/₹5,000 received.*Record money received/);
    const red = await card('Rahul').locator('*').evaluateAll((l) => l.filter((e) => !e.children.length && getComputedStyle(e).color === 'rgb(192, 41, 62)').map((e) => e.textContent));
    expect(red).toEqual(['Overdue by 10 days']);
    // Its button acts by itself; the card stays closed.
    await card('HDFC car loan').getByRole('button', { name: /^Record/ }).click();
    expect(await dialog(s.page).getByRole('heading', { level: 2 }).innerText()).toBe('Record repayment');
    await s.page.keyboard.press('Escape');
    await s.page.getByRole('dialog').waitFor({ state: 'detached' });
    await s.page.getByRole('button', { name: /^HDFC car loan/ }).click();
    await dialog(s.page).getByText('26 Mar 2030').waitFor();
  });

  it('CARD-24 a loan without EMI counts the agreed total', async () => {
    const api = new MockApi();
    api.loans = [{ ...loans()[2], name: 'Agreed', principal: 10000, total: 12000, interestRate: 5 }];
    const s = await start({ api });
    await go(s.page, '/loans');
    expect(await text(s.page.locator('li.card'))).toMatch(/₹12,000 left/);
  });

  it('CARD-30, CARD-31, CARD-33, CARD-34 investment cards', async () => {
    const api = new MockApi();
    const [, sip, , , fd, mf] = investments();
    api.investments = [
      sip, { ...sip, id: 'novalue', name: 'No value', currentValue: null, interestRate: 12 },
      { ...fd, id: 'tomorrow', name: 'Tomorrow', maturityDate: '2026-12-29' }, { ...fd, id: 'today', name: 'Today', maturityDate: '2026-12-28' }, { ...fd, id: 'yesterday', name: 'Yesterday', maturityDate: '2026-12-27' },
      { ...mf, id: 'down', name: 'Down', currentValue: 49000 }, { ...mf, id: 'same', name: 'Same', currentValue: 50000 }, { ...mf, id: 'up', name: 'Up', currentValue: 58200 },
    ];
    const s = await start({ api, width: 390, touch: true });
    await go(s.page, '/investments');
    const t = (n: string) => text(s.page.locator('li.card').filter({ hasText: n }).first());
    expect(await t('Parag Parikh')).toMatch(/₹2,26,400.*Month 21 of 120/);
    expect(await s.page.locator('main').innerText()).not.toContain('₹12,00,000');
    expect(await t('No value')).toMatch(/₹10,000.*(a month|each month).*Add value/);
    expect(await t('No value')).not.toMatch(/estimate|about ₹/i);
    expect(await t('Tomorrow')).toContain('Matures in 1 day');
    expect(await t('Today')).toContain('Matured on 28 Dec.');
    expect(await t('Yesterday')).toContain('Matured on 27 Dec.');
    expect(await t('Down')).toMatch(/Down ₹1,000/);
    expect(await t('Same')).toContain('Same as you put in');
    expect(await t('Up')).toMatch(/Up ₹8,200/);
    const colours = await s.page.locator('li.card .tnum').evaluateAll((l) => [...new Set(l.map((e) => getComputedStyle(e).color))]);
    expect(colours.filter((c) => !['rgb(13, 27, 62)', 'rgb(91, 100, 128)'].includes(c))).toEqual([]);
    await s.page.getByRole('button', { name: /^Parag Parikh/ }).click();
    expect(await text(dialog(s.page))).toMatch(/Put in, if no month was missed:? ₹2,10,000/);
  });
});

describe('budgets', () => {
  const overall = (s: Session) => text(s.page.getByRole('region', { name: 'Overall' }));

  it('CARD-41, CARD-43 the total leaves out categories without a limit', async () => {
    const s = await start({ width: 390, touch: true });
    await go(s.page, '/budgets');
    const t = await overall(s);
    for (const part of ['₹20,630', '₹57,370 of ₹78,000', '₹5,157 a day']) expect(t).toContain(part);
    const warn = await s.page.getByRole('region', { name: 'Overall' }).locator('*').evaluateAll((l) => l.filter((e) => ['rgb(192, 41, 62)', 'rgb(138, 90, 0)'].includes(getComputedStyle(e).color)).length);
    expect(warn).toBe(0);
  });

  it.each([
    ['2026-12-01T00:01:00+05:30', 1, 31, 31], ['2026-12-31T23:59:00+05:30', 31, 31, 1], ['2027-02-28T10:00:00+05:30', 28, 28, 1],
  ])('CARD-42 at %s it is day %i of %i with %i left', async (now, day, days, left) => {
    const s = await start({ now });
    await go(s.page, '/budgets');
    const t = await overall(s);
    expect(t).toMatch(new RegExp(`Day ${day} of ${days}|${left} days? left`, 'i'));
    expect(t).not.toMatch(/NaN|Infinity/);
  });

  it('CARD-44 a past month has no day count and no daily amount', async () => {
    const s = await start();
    s.api.budgets['2026-11'] = budgets();
    await go(s.page, '/budgets');
    await s.page.getByRole('button', { name: 'Previous month' }).click();
    await s.page.getByText('November 2026').waitFor();
    await settled(s.page);
    const t = await overall(s);
    expect(t).toContain('Left over');
    expect(t).not.toMatch(/a day|days? left|Day \d/);
  });

  it('CARD-45 what earlier months left, or took', async () => {
    const api = new MockApi();
    api.budgets.all = [
      { category: 'food', limit: 10000, spent: 11000, rollover: true, carry: 3200 }, { category: 'groceries', limit: 10000, spent: 5000, rollover: true, carry: -900 }, { category: 'transport', limit: 1000, spent: 100, rollover: true, carry: -1500 },
    ];
    const s = await start({ api });
    await go(s.page, '/budgets');
    const li = (n: string) => text(s.page.locator('#budgets-list li').filter({ hasText: n }));
    expect(await li('Food')).toMatch(/₹11,000 of ₹13,200 ₹2,200 nearly used Includes ₹3,200 left from earlier months/);
    expect(await li('Groceries')).toMatch(/₹5,000 of ₹9,100 ₹4,100 left ₹900 taken off for earlier overspending/);
    expect(await li('Transport')).toMatch(/₹600 over/);
    expect(await s.page.locator('main').innerText()).not.toMatch(/NaN|Infinity/);
  });
});
