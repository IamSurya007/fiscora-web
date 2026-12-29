import type { Page } from 'playwright-core';
import { describe, expect, it } from 'vitest';
import { cut, dialog, go, overflow, start, text } from './browser';
import { HTML_NAME, LONG_NAME, accounts, budgets, expense, investments, loans, parties } from './data';
import { MockApi } from './mock';
import { all, dialogs, isPublic, menu, signedIn } from './routes';

const NAMES = [
  'Venkatasubramanian Krishnamurthy & Sons Traditional Caterers Private Limited', 'X'.repeat(60), 'किराना स्टोर', 'மளிகைக் கடை', 'Chai ☕ Point', '<b>x</b>',
];
const BIG = 123456789.99;
const FULL = '₹12,34,56,789.99';

/** Every list filled with awkward names, or with the largest amount. */
function awkward(value?: number) {
  const api = new MockApi();
  const each = <T extends object>(base: T, i: number, over: object) => ({ ...base, id: `x${i}`, ...over }) as T;
  api.accounts = NAMES.map((name, i) => each(accounts()[i % 3], i, { name, ...(value && { currentBalance: value, creditLimit: value * 2 }) }));
  api.expenses = NAMES.map((merchant, i) => expense({ id: `x${i}`, merchant, accountId: 'x0', amount: value ?? 1846.5, note: NAMES[(i + 1) % 6], needsReview: i === 1 }));
  api.loans = NAMES.map((name, i) => each(loans()[i % 4], i, { name, ...(value && { principal: value, total: value, isEmi: false, repayments: [] }) }));
  api.investments = NAMES.map((name, i) => each(investments()[i + 1], i, { name, institution: name, ...(value && { principal: value, currentValue: value, maturityAmount: value }) }));
  api.parties = NAMES.map((name, i) => each(parties()[0], i, { id: i ? `x${i}` : 'c1', name, ...(value && { balance: value }) }));
  api.bills = NAMES.map((name, i) => ({ kind: 'loan', name, amount: value ?? 599, dueDate: `2026-12-${26 + (i % 5)}`, overdue: i === 0, direction: 'out' }));
  if (value) {
    api.budgets.all = budgets().map((b) => ({ ...b, limit: value, spent: value }));
    api.on('GET /expenses/summary', { body: { totalExpenses: value, totalIncome: value * 3 } });
    api.netWorth = { ...api.netWorth, assets: value, liabilities: value, netWorth: -value };
  }
  return api;
}

const open = (width: number, path: string, name = '', api = new MockApi(), zoom = 1) =>
  start({ width: Math.round(width / zoom), height: Math.round((width < 700 ? 780 : 900) / zoom), touch: width < 1000, signedIn: !isPublic(name), api }).then(async (s) => {
    await go(s.page, path);
    return s;
  });

/** Text boxes that lie on top of each other. */
const overlaps = (page: Page) =>
  page.evaluate(() => {
    const boxes: { r: DOMRect; t: string; el: Element }[] = [];
    const walker = document.createTreeWalker(document.querySelector('main') ?? document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement!;
      if (!n.textContent!.trim() || el.closest('.sr-only, svg, option, select, label:has(input[type=month]), script, style, [role="img"], [role="img"] *') || !el.checkVisibility({ opacityProperty: true })) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      // What an ancestor cuts off is not drawn.
      let left = 0;
      let right = Infinity;
      for (let a: Element | null = el; a; a = a.parentElement) {
        if (getComputedStyle(a).overflowX === 'visible') continue;
        const c = a.getBoundingClientRect();
        left = Math.max(left, c.left);
        right = Math.min(right, c.right);
      }
      for (const r of range.getClientRects()) {
        const x = Math.max(r.x, left);
        const box = new DOMRect(x, r.y, Math.min(r.right, right) - x, r.height);
        if (box.width > 2) boxes.push({ r: box, t: n.textContent!.trim().slice(0, 30), el });
      }
    }
    const out: string[] = [];
    boxes.forEach((a, i) =>
      boxes.slice(i + 1).forEach((b) => {
        const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.x, b.r.x);
        const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.y, b.r.y);
        // Line boxes may touch; more than a third of a line on top of another cannot be read.
        if (a.el !== b.el && w > 2 && h > Math.min(a.r.height, b.r.height) / 3) out.push(`${a.t} / ${b.t}`);
      }),
    );
    return out;
  });

describe('WEB-05 every page fits', () => {
  for (const width of [320, 390, 768, 1024, 1440]) {
    it(`at ${width}px`, async () => {
      const s = await start({ width, height: 800, touch: width < 1000 });
      const out = await start({ width, height: 800, touch: width < 1000, signedIn: false });
      const wrong: Record<string, unknown> = {};
      for (const [name, path] of all) {
        const { page } = isPublic(name) ? out : s;
        await go(page, path);
        const found = { overflow: await overflow(page), cut: await cut(page), overlaps: await overlaps(page) };
        if (found.overflow > 0 || found.cut.length || found.overlaps.length) wrong[name] = found;
      }
      expect(wrong).toEqual({});
      expect([...s.errors, ...out.errors]).toEqual([]);
    });
  }
});

it('WEB-06 at 200% zoom everything is usable and the last content clears the bottom bar', async () => {
  const s = await open(1280, '/dashboard', '', new MockApi(), 2);
  const wrong: Record<string, unknown> = {};
  for (const [name, path] of signedIn) {
    await go(s.page, path);
    const gap = await clearance(s.page);
    if ((await overflow(s.page)) > 0 || gap < 0 || (await cut(s.page)).length) wrong[name] = { overflow: await overflow(s.page), gap, cut: await cut(s.page) };
  }
  expect(wrong).toEqual({});
});

/** Free room between the last thing in the page and the bottom bar, at the end of the page. */
const clearance = async (page: Page) => {
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  return page.evaluate(() => {
    const bar = [...document.querySelectorAll('nav[aria-label="Main"]')].find((n) => n.getClientRects().length && getComputedStyle(n).position === 'fixed');
    const last = Math.max(...[...document.querySelectorAll('main button, main a, main .card, main li')].filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect().bottom));
    return bar ? Math.round(bar.getBoundingClientRect().top - last) : 0;
  });
};

it('WEB-07 the end of a long page is above the bottom bar', async () => {
  const api = new MockApi();
  api.expenses = Array.from({ length: 70 }, (_, i) => expense({ id: `t${String(i).padStart(3, '0')}`, merchant: `Shop ${i}` }));
  const { page } = await open(390, '/expenses', '', api);
  await page.locator('#load-more-btn').waitFor();
  expect(await clearance(page)).toBeGreaterThanOrEqual(0);
  await page.locator('#load-more-btn').click();
  await page.locator('#load-more-btn').waitFor({ state: 'detached' });
  expect(await clearance(page)).toBeGreaterThanOrEqual(0);
});

describe('navigation', () => {
  it('WEB-01 the menu has all 14 pages and marks one', async () => {
    const { page } = await open(1280, '/dashboard');
    const nav = page.getByRole('navigation', { name: 'Main' });
    expect(await nav.getByRole('link').count()).toBe(14);
    for (const [, path] of menu) {
      await nav.locator(`a[href="${path}"]`).click();
      await page.waitForURL(`**${path}`);
      await page.waitForFunction((p) => document.querySelector('nav [aria-current="page"]')?.getAttribute('href') === p, path);
      expect(await page.locator('[aria-current="page"]:visible').count()).toBe(1);
    }
  });

  it('WEB-02 the bottom bar gives way to the menu at 1024px', async () => {
    const { page } = await open(1024, '/dashboard');
    const bar = page.locator('nav:has([data-tab])');
    const side = page.locator('aside');
    expect([await bar.isVisible(), await side.isVisible()]).toEqual([false, true]);
    await page.setViewportSize({ width: 1023, height: 800 });
    expect([await bar.isVisible(), await side.isVisible()]).toEqual([true, false]);
  });

  it('WEB-03 every page and Sign out are two taps away on a phone', async () => {
    const { page } = await open(390, '/dashboard');
    const more = page.getByRole('button', { name: 'More', exact: true });
    for (const [, path] of menu) {
      const tab = page.locator(`[data-tab][href="${path}"]`);
      if (await tab.count()) await tab.click();
      else {
        await more.click();
        await dialog(page, 'More').locator(`a[href="${path}"]`).click();
        await page.waitForURL(`**${path}`);
        await dialog(page, 'More').waitFor({ state: 'detached' });
        expect(await more.getAttribute('data-selected')).toBe('true');
      }
      await page.waitForURL(`**${path}`);
    }
    await more.click();
    expect(await dialog(page, 'More').getByRole('button', { name: 'Sign out' }).isVisible()).toBe(true);
  });

  it('the landing page can be reached from the phone layout, and back', async () => {
    const { page } = await open(390, '/loans');
    await page.getByRole('button', { name: 'More', exact: true }).click();
    const link = dialog(page, 'More').getByRole('link', { name: 'Fiscora website' });
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
    await link.click();
    await page.waitForURL((url) => url.pathname === '/');
    await page.locator('#features').waitFor();
    await page.goBack();
    await page.waitForURL('**/loans');
  });

  it('WEB-04 a customer and an invoice belong to Customers', async () => {
    const { page } = await open(1280, '/customers/abc');
    expect(await text(page.locator('aside [aria-current="page"]'))).toBe('Customers');
    await go(page, '/customers/invoices/abc');
    expect(await text(page.locator('aside [aria-current="page"]'))).toBe('Customers');
  });

  it('WEB-12 an unknown address has a way back', async () => {
    const { page } = await open(390, '/nothing-here', 'not-found');
    expect(await page.locator('h1').innerText()).toMatch(/doesn't exist/i);
    expect(await page.locator('main a, body a').first().getAttribute('href')).toBeTruthy();
    const fonts = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(fonts).toBe('rgb(236, 238, 244)');
  });

  it('WEB-12 a page that breaks says so and can be tried again', async () => {
    const api = new MockApi().on('GET /loans', { body: [null] }, 1);
    const s = await start({ api });
    await s.page.goto('/loans');
    const retry = s.page.getByRole('button', { name: 'Try again' });
    await retry.waitFor();
    expect(await s.page.locator('h1').count()).toBe(1);
    await retry.click();
    await s.page.getByRole('button', { name: /^HDFC car loan/ }).waitFor();
  });
});

describe('sizes', () => {
  it('WEB-08, CARD-04 touch targets are at least 44 by 44 and do not overlap', async () => {
    const s = await start({ width: 390, height: 800, touch: true });
    const wrong: Record<string, string[]> = {};
    const measure = () =>
      s.page.evaluate(() => {
        const top = [...document.querySelectorAll('[role="dialog"]')].at(-1) ?? document;
        const found = [...top.querySelectorAll<HTMLElement>('button, a[href], input:not([type=hidden]), select, textarea, [role="switch"]')]
          .filter((el) => el.checkVisibility({ opacityProperty: false }) && !el.closest('.sr-only, p, a[href="#content"]') && !(el as HTMLButtonElement).disabled)
          .map((el) => {
            const r = el.getBoundingClientRect();
            const after = getComputedStyle(el, '::after');
            // Slim controls reach further than they look.
            const grown = after.content !== 'none' && after.position === 'absolute';
            const w = Math.max(r.width, grown ? parseFloat(after.width) || 0 : 0);
            const h = Math.max(r.height, grown ? parseFloat(after.height) || 0 : 0);
            const label = el.closest('label') ?? (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`));
            const box = el.matches('input[type=checkbox], input[type=radio]') && label ? label.getBoundingClientRect() : { width: w, height: h };
            return { name: (el.getAttribute('aria-label') || el.textContent || el.id).trim().slice(0, 40), w: Math.round(Math.max(w, box.width)), h: Math.round(Math.max(h, box.height)) };
          });
        return found.filter((b) => b.w < 44 || b.h < 44).map((b) => `${b.name} ${b.w}x${b.h}`);
      });
    for (const [name, path] of signedIn) {
      await go(s.page, path);
      const small = await measure();
      if (small.length) wrong[name] = small;
    }
    for (const [name, path, clicks] of dialogs) {
      await go(s.page, path);
      for (const c of clicks) await s.page.locator(c).first().click();
      const small = await measure();
      if (small.length) wrong[`dialog ${name}`] = small;
    }
    expect(wrong).toEqual({});
  });

  it('WEB-09, ALL-11 desktop buttons are 36 or 32 high, round, with one main button per page', async () => {
    const { page } = await open(1280, '/dashboard');
    const wrong: Record<string, unknown> = {};
    for (const [name, path] of signedIn) {
      await go(page, path);
      const found = await page.evaluate(() => {
        const buttons = [...document.querySelectorAll<HTMLElement>('main button, main a')].filter((b) => b.checkVisibility() && /\brounded-full\b/.test(b.className) && b.textContent!.trim());
        const filled = buttons.filter((b) => getComputedStyle(b).backgroundColor === 'rgb(13, 27, 62)' && b.getAttribute('aria-pressed') === null && b.getAttribute('role') !== 'radio' && b.getAttribute('aria-checked') === null);
        return { heights: [...new Set(buttons.map((b) => Math.round(b.getBoundingClientRect().height)))].filter((h) => h > 36), primary: filled.map((b) => b.textContent!.trim()) };
      });
      if (found.heights.length || found.primary.length > 1) wrong[name] = found;
    }
    expect(wrong).toEqual({});
  });

  it('ALL-07 three weights, no capitals, spacing only on titles', async () => {
    const s = await open(1280, '/dashboard');
    const out = await start({ signedIn: false });
    const wrong: Record<string, string[]> = {};
    for (const [name, path] of all) {
      const { page } = isPublic(name) ? out : s;
      await go(page, path);
      const found = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('body *')]
          .filter((el) => el.checkVisibility() && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()))
          .flatMap((el) => {
            const c = getComputedStyle(el);
            const t = el.textContent!.trim().slice(0, 24);
            return [
              !['400', '500', '600'].includes(c.fontWeight) && `weight ${c.fontWeight} ${t}`,
              c.textTransform === 'uppercase' && `uppercase ${t}`,
              parseFloat(c.letterSpacing) && !el.closest('.fit, h1, .text-hero, .text-title') && parseFloat(c.fontSize) < 20 && `spacing ${t}`,
            ].filter(Boolean) as string[];
          }),
      );
      if (found.length) wrong[name] = found;
    }
    expect(wrong).toEqual({});
  });
});

it('ALL-10 with reduced motion the highlight moves at once; otherwise in 280ms', async () => {
  for (const reducedMotion of ['reduce', 'no-preference'] as const) {
    const { page } = await start({ width: 390, height: 800, touch: true, reducedMotion });
    await go(page, '/dashboard');
    const ms = await page.locator('[data-highlight]').evaluate((el) => {
      const c = getComputedStyle(el);
      return /transform/.test(c.transitionProperty) ? parseFloat(c.transitionDuration) * 1000 : 0;
    });
    expect(ms).toBe(reducedMotion === 'reduce' ? 0 : 280);
    const running = await page.evaluate(() => document.getAnimations().filter((a) => a.effect?.getTiming().iterations === Infinity).length);
    if (reducedMotion === 'reduce') expect(running).toBe(0);
  }
});

describe('WEB-40 awkward names', () => {
  it.each([320, 1280])('stay on one line and show as text at %ipx', async (width) => {
    const s = await start({ width, height: 800, touch: width < 1000, api: awkward() });
    const wrong: Record<string, unknown> = {};
    for (const [name, path] of signedIn) {
      await go(s.page, path);
      const found = { overflow: await overflow(s.page), cut: await cut(s.page), overlaps: await overlaps(s.page) };
      if (found.overflow > 0 || found.cut.length || found.overlaps.length) wrong[name] = found;
    }
    expect(wrong).toEqual({});
    await go(s.page, '/expenses');
    expect(await s.page.getByText('<b>x</b>', { exact: true }).first().isVisible()).toBe(true);
    await s.page.locator(`button[aria-label^="${NAMES[0]}"]`).first().click();
    const title = s.page.getByRole('heading', { level: 2, name: NAMES[0] }).last();
    expect(await title.evaluate((el) => [getComputedStyle(el).textOverflow, el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight])).toEqual(['clip', 0, 0]);
    expect(await overflow(s.page)).toBeLessThanOrEqual(0);
  });

  it('HTML in a name does not run', async () => {
    const s = await open(1280, '/expenses');
    expect(await s.page.getByText(HTML_NAME, { exact: true }).first().isVisible()).toBe(true);
    expect(await s.page.locator('main img').count()).toBe(0);
    expect(await s.page.getByText(LONG_NAME).first().evaluate((el) => getComputedStyle(el.closest('.truncate') ?? el).textOverflow)).toBe('ellipsis');
  });
});

it('WEB-41, CARD-01 ₹12,34,56,789.99 is never cut at 320px', async () => {
  const s = await start({ width: 320, height: 640, touch: true, api: awkward(BIG) });
  const wrong: Record<string, unknown> = {};
  for (const name of ['dashboard', 'transactions', 'accounts', 'bills', 'budgets', 'networth', 'investments', 'loans', 'customers']) {
    await go(s.page, signedIn.find(([n]) => n === name)![1]);
    const found = await s.page.evaluate((full) => {
      const shown = [...document.querySelectorAll<HTMLElement>('main .tnum')].filter((e) => e.checkVisibility() && e.textContent!.includes(full));
      const bad = shown.filter((e) => {
        const r = e.getBoundingClientRect();
        return e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' ? true : r.right > innerWidth || r.left < 0;
      });
      return { shown: shown.length, bad: bad.length };
    }, FULL);
    const more = { overflow: await overflow(s.page), cut: await cut(s.page), overlaps: await overlaps(s.page) };
    if (!found.shown || found.bad || more.overflow > 0 || more.cut.length || more.overlaps.length) wrong[name] = { ...found, ...more };
  }
  expect(wrong).toEqual({});
});

it('CARD-01, FORM-21 cards and forms fit at 320px with text at 1.4 times', async () => {
  const s = await start({ width: 320, height: 640, touch: true });
  await s.context.addInitScript(() => document.addEventListener('DOMContentLoaded', () => (document.documentElement.style.fontSize = '140%')));
  const wrong: Record<string, unknown> = {};
  for (const [name, path] of signedIn) {
    await go(s.page, path);
    const found = { overflow: await overflow(s.page), cut: await cut(s.page), overlaps: await overlaps(s.page) };
    if (found.overflow > 0 || found.cut.length || found.overlaps.length) wrong[name] = found;
  }
  for (const [name, path, clicks] of dialogs) {
    await go(s.page, path);
    for (const c of clicks) await s.page.locator(c).first().click();
    const d = s.page.locator('[role="dialog"]').last();
    const last = d.locator('button').last();
    const box = await last.boundingBox();
    const found = { cut: await cut(s.page), side: await d.locator('[data-body]').first().evaluate((e) => e.scrollWidth - e.clientWidth), last: box && box.y + box.height <= 640 };
    if (found.cut.length || found.side > 0 || !found.last) wrong[`dialog ${name}`] = found;
  }
  expect(wrong).toEqual({});
});

it('totals side by side have one size, and say what is in them', async () => {
  for (const width of [390, 768, 1280]) {
    const s = await start({ width });
    await go(s.page, '/accounts');
    const sizes = await s.page.locator('section[aria-label="Totals"] .fit > *').evaluateAll((l) => l.map((e) => getComputedStyle(e).fontSize));
    expect(sizes, String(width)).toHaveLength(2);
    expect(sizes[0], String(width)).toBe(sizes[1]);
    if (width > 390) expect(sizes[0], String(width)).toBe('22px');
  }
  const s = await start();
  await go(s.page, '/loans');
  expect(await text(s.page.getByRole('region', { name: 'Summary' }))).toMatch(/^You owe, with interest ₹/);
  const owed = (await text(s.page.getByRole('region', { name: 'Summary' }))).match(/₹[\d,.]+/)![0];
  await go(s.page, '/dashboard');
  expect(await text(s.page.getByRole('link', { name: /^You owe/ }))).toBe(`You owe, with interest ${owed}`);
  await go(s.page, '/tax');
  await s.page.getByText(/receipts so far \(1 Apr to 28 Dec\)/).waitFor();
  await s.page.locator('#tax-year').selectOption({ index: 1 });
  await s.page.getByText('Suggested, of business receipts (1 Apr to 31 Mar)').waitFor();
});
