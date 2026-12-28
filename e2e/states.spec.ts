import type { Page } from 'playwright-core';
import { describe, expect, it } from 'vitest';
import { WEB } from './config';
import { cut, dialog, go, offline, overflow, settled, start, text } from './browser';
import { expense, loans } from './data';
import { MockApi } from './mock';
import { menu, signedIn } from './routes';

/** What can be read on the page, without chart axes and the options inside selects. */
const main = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    const walker = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement!;
      if (n.textContent!.trim() && !el.closest('svg, select, .recharts-wrapper') && el.checkVisibility()) out.push(n.textContent!.trim());
    }
    return out.join(' ').replace(/\s+/g, ' ');
  });
const again = (page: Page) => page.locator('main').getByRole('button', { name: 'Try again' });
const step = (page: Page, name: 'Previous month' | 'Next month') => page.getByRole('button', { name, exact: true });
/** "Nothing here" texts, which must not stand in for a failure. */
const EMPTY = /No loans|No investments|No accounts|No budgets|Nothing recorded|Nothing due|No customers|No invoices|Set a monthly limit|Add your first|Nothing here yet|You owe nothing|not shown yet/i;

describe('WEB-20, WEB-21 a failed request', () => {
  /** Helps with suggestions or names only: the page is complete and honest without it. */
  const helpers = new Set(['GET /categories', 'GET /accounts', 'GET /expenses', 'GET /parties', 'GET /business-profile', 'GET /privacy/contact']);
  const own: Record<string, string[]> = { accounts: ['GET /accounts'], transactions: ['GET /expenses'], dashboard: ['GET /expenses'], customers: ['GET /parties'] };
  it.each(signedIn)('%s says what could not be loaded, and Try again loads it', async (name, path) => {
    const s = await start();
    await go(s.page, path);
    const good = await main(s.page);
    const gets = [...new Set(s.api.log.filter((r) => r.method === 'GET').map((r) => `GET ${r.path}`))];
    const cardsWhenGood = await s.page.locator('main .card').count();
    for (const get of gets) {
      s.api.on(get, { status: 500, body: { statusCode: 500, message: 'Internal server error' } });
      await go(s.page, path);
      const needed = !helpers.has(get) || own[name]?.includes(get);
      if (needed) {
        await again(s.page).first().waitFor().catch(() => { throw new Error(`${get}: no Try again`); });
        const shown = await main(s.page);
        expect(shown, get).toMatch(/Couldn't load/);
        expect(shown.match(EMPTY)?.[0], get).toBe(undefined);
        expect(shown, get).not.toMatch(/Internal server|NaN|undefined/);
        if (cardsWhenGood > 2 && gets.length > 3) expect(await s.page.locator('main .card').count(), `${get}: other cards`).toBeGreaterThan(1);
      }
      s.api.reset();
      for (let i = 0; i < 6 && (await again(s.page).count()); i++) {
        await again(s.page).first().click();
        await settled(s.page);
        await s.page.waitForTimeout(100);
      }
      if (needed) expect(await main(s.page), `${get}: after Try again`).toBe(good);
    }
  });
});

describe('WEB-22 with nothing recorded', () => {
  it.each(menu)('%s has a message and zeros, not errors', async (name, path) => {
    const s = await start({ api: new MockApi().empty() });
    s.api.on('GET /expenses/summary', { body: { totalExpenses: 0, totalIncome: 0 } });
    if (name === 'review') {
      s.api.on('GET /insights/month-review', (r) => ({
        body: { month: r.query.month, income: 0, spent: 0, net: 0, savingsRate: null, previous: { income: 0, spent: 0 }, comparedWith: 'sameDays', spentChangePct: null, incomeChangePct: null, daysInMonth: 31, daysElapsed: 28, dailyAverage: 0, noSpendDays: 28, daily: [], trend: [], topCategories: [], biggestUp: null, biggestDown: null, biggest: [], transactionCount: 0 },
      }));
    }
    await go(s.page, path);
    const shown = await main(s.page);
    expect(shown).not.toMatch(/NaN|Infinity|undefined|null|-₹0|Couldn't load/);
    expect(await again(s.page).count()).toBe(0);
    expect(s.errors).toEqual([]);
    if (['transactions', 'accounts', 'bills', 'budgets', 'investments', 'loans', 'customers'].includes(name)) {
      expect(await s.page.locator('main .text-center button, main .text-center a').count()).toBeGreaterThanOrEqual(1);
    }
    if (['dashboard', 'transactions', 'networth'].includes(name)) expect(shown).toMatch(/₹0(?!\.)/);
  });
});

describe('WEB-23 slow replies', () => {
  it.each([[390, true], [1280, false]] as const)('keep the layout still at %ipx', async (width, touch) => {
    const wrong: Record<string, number> = {};
    for (const [name, path] of menu) {
      const s = await start({ width, height: 800, touch });
      s.api.on(/^GET /, { delay: 1200 });
      await s.context.addInitScript(() => {
        const w = window as unknown as { shift: number };
        w.shift = 0;
        new PerformanceObserver((l) => l.getEntries().forEach((e) => (w.shift += (e as unknown as { value: number; hadRecentInput: boolean }).value))).observe({ type: 'layout-shift', buffered: true });
      });
      await s.page.goto(path);
      await s.page.locator('main [aria-label="Loading"], main .skeleton').first().waitFor();
      expect(await main(s.page), name).not.toMatch(/₹0|Couldn't/);
      await settled(s.page);
      await s.page.waitForTimeout(300);
      const shift = await s.page.evaluate(() => (window as unknown as { shift: number }).shift);
      if (shift >= 0.1) wrong[name] = Math.round(shift * 1000) / 1000;
      await s.context.close();
    }
    expect(wrong).toEqual({});
  });

  it('keep the old month in view, dimmed, until the new one is there', async () => {
    const s = await start();
    await go(s.page, '/expenses');
    s.api.on(/^GET /, { delay: 1000 });
    await step(s.page, 'Previous month').click();
    await s.page.waitForTimeout(300);
    expect(await s.page.getByText('Third Wave Coffee').first().isVisible()).toBe(true);
    expect(await s.page.locator('main [aria-busy="true"]').first().evaluate((e) => Number(getComputedStyle(e).opacity))).toBeLessThan(1);
    await settled(s.page);
    expect(await s.page.getByText('Third Wave Coffee').count()).toBe(0);
  });
});

describe('WEB-24 a late reply does not replace a newer one', () => {
  it.each([
    ['transactions', '/expenses'], ['budgets', '/budgets'], ['review', '/review'], ['business', '/business'],
  ])('%s: November arrives after December', async (_, path) => {
    const s = await start();
    s.api.on('GET /expenses/summary', (r) => ({ body: r.query.month === '2026-12' ? { totalExpenses: 57370, totalIncome: 95000 } : { totalExpenses: 111, totalIncome: 222 } }));
    s.api.on('GET /budgets/2026-11/status', { body: { budgets: [], safeToSpend: null } });
    await go(s.page, path);
    const before = await main(s.page);
    s.api.on(/^GET /, (r) => (/2026-11/.test(JSON.stringify(r)) ? { delay: 900 } : undefined));
    await step(s.page, 'Previous month').click();
    await s.page.waitForTimeout(100);
    expect(s.api.log.some((r) => /2026-11/.test(JSON.stringify(r)))).toBe(true);
    await step(s.page, 'Next month').click();
    await s.page.waitForTimeout(1300);
    await settled(s.page);
    expect(await main(s.page)).toBe(before);
  });

  it('a range, a year and a search', async () => {
    const s = await start();
    await go(s.page, '/networth');
    const range = s.page.getByRole('radio');
    await range.filter({ hasText: '3M' }).click();
    await settled(s.page);
    const before = await main(s.page);
    s.api.on('GET /networth/history', (r) => (r.query.days === '90' ? undefined : { delay: 900 }));
    await range.filter({ hasText: '1M' }).click();
    await s.page.waitForTimeout(100);
    await range.filter({ hasText: '3M' }).click();
    await s.page.waitForTimeout(1300);
    expect(await main(s.page)).toBe(before);

    s.api.reset();
    await go(s.page, '/expenses');
    s.api.on('GET /expenses', (r) => (r.query.q === 'uber' ? { delay: 900 } : undefined));
    await s.page.locator('#expense-filter-search').fill('uber');
    await s.page.waitForTimeout(450);
    await s.page.locator('#expense-filter-search').fill('myntra');
    await s.page.waitForTimeout(1600);
    expect(await s.page.locator('#expenses-table tbody tr').count()).toBe(1);
    expect(await text(s.page.locator('#expenses-table tbody tr'))).toMatch(/Myntra/);
  });
});

describe('sessions and errors', () => {
  it('WEB-25, FORM-10 offline: says so, saves nothing and keeps the form', async () => {
    const s = await start();
    await go(s.page, '/expenses');
    await offline(s);
    await s.page.getByText("You're offline. Showing what was loaded earlier.").waitFor();
    await s.page.locator('#add-expense-btn').click();
    await s.page.locator('#expense-amount').fill('460');
    await s.page.locator('#expense-merchant').fill('Test shop');
    await s.page.locator('#expense-submit-btn').click();
    const alert = dialog(s.page).getByRole('alert');
    await alert.waitFor();
    expect(await text(alert)).toBe("You're offline. Nothing was saved. Your changes are still here.");
    expect(await s.page.locator('#expense-amount').inputValue()).toBe('460');
    expect(await s.page.locator('#expense-merchant').inputValue()).toBe('Test shop');
    await offline(s, false);
    await s.page.locator('#expense-submit-btn').click();
    await dialog(s.page).waitFor({ state: 'detached' });
    expect(s.api.expenses.filter((e) => e.merchant === 'Test shop').length).toBe(1);
    expect(s.page.url()).toContain('/expenses');
  });

  it('WEB-25 opening a page while offline keeps the user signed in', async () => {
    const s = await start();
    await go(s.page, '/dashboard');
    await s.page.waitForTimeout(500);
    await offline(s);
    await s.page.locator('aside a[href="/loans"]').click();
    await s.page.waitForURL('**/loans');
    await again(s.page).first().waitFor();
    expect(await main(s.page)).toMatch(/offline.*Couldn't load your loans/i);
    await offline(s, false);
    await again(s.page).first().click();
    await s.page.getByRole('button', { name: /^HDFC car loan/ }).waitFor();
  });

  it('WEB-26 an expired session goes to sign-in and remembers the page', async () => {
    const s = await start();
    s.auth.refresh = 'fail';
    s.api.on(/./, { status: 401, body: { statusCode: 401, message: 'Unauthorized' } });
    let loads = 0;
    s.page.on('framenavigated', (f) => f === s.page.mainFrame() && loads++);
    await s.page.goto('/expenses?x=1');
    await s.page.getByText("You've been signed out. Sign in to continue.").waitFor();
    expect(new URL(s.page.url()).searchParams.get('redirect')).toBe('/expenses?x=1');
    await s.page.waitForTimeout(1000);
    expect(loads).toBeLessThan(5);
    expect(new URL(s.page.url()).pathname).toBe('/login');
    // Signed in again, the proxy sends the visitor to the page they wanted.
    await s.context.addCookies([{ name: 'fiscora-session', value: '1', url: WEB }]);
    expect((await s.context.request.get(s.page.url(), { maxRedirects: 0 })).headers().location).toMatch(/\/expenses\?x=1$/);
  });

  it('WEB-27 one refused token is renewed without the user noticing', async () => {
    const s = await start();
    s.api.on('GET /loans', { status: 401, body: { statusCode: 401, message: 'Unauthorized' } }, 1);
    await go(s.page, '/loans');
    await s.page.getByRole('button', { name: /^HDFC car loan/ }).waitFor();
    expect(s.api.calls('GET /loans').length).toBe(2);
    expect(s.auth.refreshes).toBe(1);
    expect(await again(s.page).count()).toBe(0);
  });

  it.each(['https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)'])('WEB-28 never leaves for %s', async (to) => {
    const s = await start();
    const res = await s.context.request.get(`/login?redirect=${encodeURIComponent(to)}`, { maxRedirects: 0 });
    expect(new URL(res.headers().location, WEB).href).toBe(`${WEB}/dashboard`);
  });

  it('WEB-29 too many requests', async () => {
    const s = await start();
    s.api.on('GET /loans', { status: 429, body: { statusCode: 429, message: 'ThrottlerException: Too Many Requests' } });
    await go(s.page, '/loans');
    await s.page.getByText('Too many requests. Try again in a minute.').first().waitFor();
    expect(s.page.url()).toContain('/loans');
    expect(await main(s.page)).not.toMatch(/Throttler/);
    s.api.reset();
    await s.page.locator('#add-loan-btn').click();
    s.api.on('POST /loans', { status: 429, body: { message: 'ThrottlerException' } });
    await s.page.locator('#loan-principal').fill('5000');
    await s.page.locator('#loan-name').fill('Meera');
    await s.page.locator('#loan-submit-btn').click();
    expect(await text(dialog(s.page).getByRole('alert').first())).toBe('Too many requests. Try again in a minute.');
  });

  it('WEB-30 several mistakes from the server read as sentences', async () => {
    const s = await start();
    await go(s.page, '/loans');
    s.api.on('POST /loans', { status: 400, body: { statusCode: 400, message: ['name must be shorter', 'principal must be a number'] } });
    await s.page.locator('#add-loan-btn').click();
    await s.page.locator('#loan-principal').fill('5000');
    await s.page.locator('#loan-name').fill('Meera');
    await s.page.locator('#loan-submit-btn').click();
    expect(await text(dialog(s.page).getByRole('alert').first())).toBe('Name must be shorter. Principal must be a number');
  });

  it('API-60 opening a page takes fewer than 15 requests', async () => {
    const counts: Record<string, number> = {};
    for (const [name, path] of signedIn) {
      const s = await start();
      await go(s.page, path);
      await s.page.waitForTimeout(200);
      counts[name] = s.api.log.length;
      await s.context.close();
    }
    expect(Object.entries(counts).filter(([, n]) => n >= 15)).toEqual([]);
  });
});

describe('dates', () => {
  it.each([
    ['2026-12-28T10:00:00+05:30', 'Asia/Kolkata'], ['2026-12-28T00:10:00+05:30', 'Asia/Kolkata'], ['2026-12-28T23:50:00+05:30', 'Asia/Kolkata'],
    ['2026-12-28T00:10:00+05:30', 'America/New_York'], ['2026-12-28T23:50:00+05:30', 'America/New_York'], ['2026-12-28T10:00:00+05:30', 'America/New_York'],
  ])('WEB-60, WEB-61 due wording at %s in %s', async (now, timezoneId) => {
    const s = await start({ now, timezoneId });
    await go(s.page, '/bills');
    const shown = await main(s.page);
    for (const label of ['Overdue by 2 days', 'Due today', 'Due tomorrow', 'Due 2 Jan 2027']) expect(shown).toContain(label);
    s.api.loans = [{ ...loans()[2], repaymentDate: '2026-12-28' }];
    await go(s.page, '/loans');
    expect(await main(s.page)).toContain('Due today');
  });

  it.each(['/expenses', '/budgets', '/review', '/dashboard'])('WEB-62 ten past midnight on New Year: %s', async (path) => {
    for (const timezoneId of ['Asia/Kolkata', 'America/New_York']) {
      const s = await start({ now: '2027-01-01T00:10:00+05:30', timezoneId });
      await go(s.page, path);
      expect(await main(s.page)).toContain('January 2027');
      if (path !== '/dashboard') expect(await step(s.page, 'Next month').isDisabled()).toBe(path !== '/budgets');
    }
  });

  it.each([['2027-03-31T23:59:00+05:30', '2026-27'], ['2027-04-01T00:01:00+05:30', '2027-28']])('WEB-63 the financial year at %s', async (now, fy) => {
    const s = await start({ now, timezoneId: 'America/New_York' });
    await go(s.page, '/tax');
    expect(s.api.calls('GET /tax/summary').at(-1)?.query.fy).toBe(fy);
    expect(await main(s.page)).toContain(`FY ${fy}`);
    await go(s.page, '/business');
    await s.page.getByRole('radio', { name: 'Year' }).click();
    await settled(s.page);
    expect(await s.page.locator('#business-year').inputValue()).toBe(fy);
  });

  it('WEB-64 either side of midnight on New Year', async () => {
    const api = new MockApi();
    api.expenses = [expense({ id: 'a', merchant: 'Before', date: '2026-12-31T18:15:00.000Z' }), expense({ id: 'b', merchant: 'After', date: '2026-12-31T18:45:00.000Z' })];
    const s = await start({ api, width: 390, touch: true, now: '2027-01-01T09:00:00+05:30' });
    await go(s.page, '/expenses');
    expect([await s.page.getByRole('heading', { name: 'Fri, 1 Jan' }).count(), await s.page.getByText('After').count(), await s.page.getByText('Before').count()]).toEqual([1, 1, 0]);
    await step(s.page, 'Previous month').click();
    await s.page.getByText('Before').waitFor();
    expect(await s.page.getByRole('heading', { name: 'Thu, 31 Dec 2026' }).count()).toBe(1);
  });

  it('WEB-65 clearing the month changes nothing', async () => {
    const s = await start();
    for (const [path, id] of [['/expenses', '#expense-filter-month'], ['/budgets', '#budget-month-picker'], ['/review', '#review-month']]) {
      await go(s.page, path);
      const before = await main(s.page);
      const n = s.api.log.length;
      await s.page.locator(id).fill('');
      await s.page.waitForTimeout(300);
      expect(s.api.log.slice(n)).toEqual([]);
      expect(await main(s.page)).toBe(before);
    }
    expect(s.api.log.filter((r) => 'month' in r.query && !r.query.month)).toEqual([]);
    expect(s.errors).toEqual([]);
  });
});

describe('page by page', () => {
  it('WEB-90 the dashboard is in order and agrees with Transactions', async () => {
    const s = await start();
    await go(s.page, '/dashboard');
    const names = await s.page.locator('main section[aria-label]').evaluateAll((l) => l.map((e) => e.getAttribute('aria-label')));
    expect(names.slice(0, 2)).toEqual(['December 2026', expect.any(String)]);
    expect(names).toEqual(expect.arrayContaining(['December 2026', 'Recent transactions', 'Net worth', 'Loans and investments']));
    const month = await text(s.page.getByRole('region', { name: 'December 2026' }));
    const [spent, income, left] = month.match(/₹[\d,.]+/g)!;
    await go(s.page, '/expenses');
    const same = await text(s.page.getByRole('region', { name: 'Month' }));
    expect(same.match(/₹[\d,.]+/g)).toEqual([spent, income, left]);
    expect(month).not.toMatch(/loan|EMI/i);
  });

  it.each([
    [{ totalExpenses: 500, totalIncome: 0 }, /Over income by ₹500/], [{ totalExpenses: 0, totalIncome: 0 }, /Left ₹0/],
  ])('WEB-42 income and spending %j', async (body, wanted) => {
    const s = await start();
    s.api.on('GET /expenses/summary', { body });
    for (const path of ['/dashboard', '/expenses']) {
      await go(s.page, path);
      expect(await main(s.page)).toMatch(wanted);
      expect(await main(s.page)).not.toMatch(/NaN|Infinity|-₹0/);
    }
  });

  it('WEB-42 a negative net worth', async () => {
    const s = await start();
    s.api.netWorth = { ...s.api.netWorth, netWorth: -412.5 };
    await go(s.page, '/networth');
    expect(await main(s.page)).toContain('-₹412.50');
  });

  it('WEB-91, CARD-40 budgets around their limit', async () => {
    const s = await start({ width: 390, touch: true });
    const rows = ([[0, 1000], [799, 1000], [800, 1000], [1000, 1000], [1010, 1000], [1000.01, 1000], [250, 0]] as const).map(([spent, limit], i) => ({ category: ['food', 'groceries', 'transport', 'shopping', 'health', 'travel', 'bills'][i], spent, limit, rollover: false }));
    s.api.budgets.all = rows;
    await go(s.page, '/budgets');
    const list = await s.page.locator('#budgets-list li').allInnerTexts();
    const of = (n: RegExp) => list.map((t) => t.replace(/\s+/g, ' ')).find((t) => n.test(t))!;
    expect(of(/^Food/)).toMatch(/₹1,000 left/);
    expect(of(/^Groceries/)).toMatch(/₹201 left/);
    expect(of(/^Transport/)).toMatch(/₹200 nearly used/);
    expect(of(/^Shopping/)).toMatch(/₹0 used up/);
    expect(of(/^Health/)).toMatch(/₹10 over/);
    expect(list.filter((t) => t.includes('₹0.01') && /over/.test(t)).length).toBe(1);
    expect(list.filter((t) => /No limit/.test(t)).length).toBe(1);
    expect(list.join()).not.toMatch(/NaN|Infinity/);
    const past = await s.page.locator('main [role="progressbar"]').evaluateAll((l) => l.filter((t) => [...t.children].some((c) => c.getBoundingClientRect().right > t.getBoundingClientRect().right + 1)).length);
    expect(past).toBe(0);
  });

  it('WEB-92 an unknown balance and an overpaid card', async () => {
    const api = new MockApi();
    api.accounts = [{ ...api.accounts[0], currentBalance: 0, openingBalance: null, balanceUnknown: true }, { ...api.accounts[1], currentBalance: -500 }];
    const s = await start({ api });
    await go(s.page, '/accounts');
    const card = await text(s.page.locator('li').filter({ hasText: 'ICICI Amazon Pay' }));
    expect(card).toMatch(/₹500 In credit/);
    expect(card).not.toMatch(/Owed/);
  });

  it('WEB-93, CARD-23 paid, overpaid, 600 instalments, no interest, no date', async () => {
    const [car] = loans();
    const base = { ...car, isEmi: false, interestRate: 0, repayments: [], status: 'ACTIVE', emiAmount: undefined, tenureMonths: undefined, emiStartDate: undefined, emiDayOfMonth: undefined };
    const api = new MockApi();
    api.loans = [
      { ...base, id: 'over', name: 'Overpaid', principal: 1000, total: 1000, status: 'PAID', repayments: [{ id: 'r', date: '2026-01-01', amount: 1500 }] },
      { ...car, id: 'long', name: 'Long', principal: 5000000, total: 30000000, interestRate: 8, tenureMonths: 600, emiAmount: 34000, repayments: [] },
      { ...car, id: 'zero', name: 'Zero', interestRate: 0, principal: 12000, total: 12000, tenureMonths: 12, emiAmount: 1000, emiStartDate: '2026-12-26', repayments: [] },
      { ...base, id: 'nodate', name: 'Nodate', principal: 700, total: 700 },
    ];
    const s = await start({ api, width: 390, height: 700, touch: true });
    await go(s.page, '/loans');
    const shown = await main(s.page);
    expect(shown).not.toMatch(/-₹|NaN|Infinity|Invalid/);
    expect(await text(s.page.locator('li').filter({ hasText: 'Nodate' }))).toMatch(/No due date/);
    await s.page.getByRole('button', { name: /^Long/ }).click();
    const d = dialog(s.page);
    await d.getByRole('button', { name: /schedule/i }).click();
    expect(await d.locator('tbody tr').count()).toBeGreaterThan(300);
    expect(await d.locator('[data-body]').evaluate((e) => e.scrollHeight > e.clientHeight && e.scrollWidth <= e.clientWidth)).toBe(true);
    expect(await d.boundingBox().then((b) => b!.height)).toBeLessThanOrEqual(700 * 0.9 + 1);
  });

  it.each([
    [0, [] as number[]], [1, [500]], [2, [500, 900]], [3, [700, 700, 700]],
  ])('WEB-94 net worth history of %i points', async (n, values) => {
    const s = await start();
    s.api.history = () => values.map((netWorth, i) => ({ date: `2026-12-${10 + i}`, assets: netWorth, liabilities: 0, netWorth, live: false }));
    await go(s.page, '/networth');
    const curve = s.page.locator('main path.recharts-curve');
    if (n < 2) {
      expect(await curve.count()).toBe(0);
      expect(await main(s.page)).toMatch(/Your trend appears after/);
    } else {
      await curve.first().waitFor({ state: 'attached' });
      const heights = (await curve.first().getAttribute('d'))!.match(/[\d.]+,[\d.]+/g)!.map((p) => Math.round(Number(p.split(',')[1])));
      expect(heights.length).toBe(n);
      expect(new Set(heights).size).toBe(n === 3 ? 1 : 2);
    }
    expect(s.errors).toEqual([]);
  });

  it('WEB-95 Settings of a production build has nothing for developers', async () => {
    const s = await start();
    await go(s.page, '/settings');
    expect(await main(s.page)).not.toMatch(/postgres|database|developer|localhost|api url|orbit/i);
  });

  it('WEB-96 a public card at its limits, and with only a name', async () => {
    for (const slug of ['long', 'name-only', 'asha-nair']) {
      const s = await start({ width: 320, height: 640, touch: true, signedIn: false });
      await go(s.page, `/c/${slug}`);
      expect([slug, await overflow(s.page), await cut(s.page)]).toEqual([slug, 0, []]);
      const blank = await s.page.locator('main li, main dd, main a, main button').evaluateAll((l) => l.filter((e) => !e.textContent!.trim() && !e.getAttribute('aria-label')).length);
      expect(blank).toBe(0);
      const filled = await s.page.locator('main a, main button').evaluateAll((l) => l.filter((e) => getComputedStyle(e).backgroundColor === 'rgb(13, 27, 62)').length);
      expect(filled).toBeLessThanOrEqual(1);
    }
  });

  it.each([['login', '/login'], ['landing', '/'], ['card', '/c/asha-nair']])('WEB-97 %s asks for nothing that needs sign-in', async (_, path) => {
    const s = await start({ signedIn: false });
    await go(s.page, path);
    await s.page.waitForTimeout(400);
    expect(s.api.log.filter((r) => !r.path.startsWith('/public'))).toEqual([]);
    expect(s.errors).toEqual([]);
  });
});


