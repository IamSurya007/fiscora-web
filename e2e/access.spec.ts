import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from 'playwright-core';
import { describe, expect, it } from 'vitest';
import { dialog, go, settled, start, text, type Session } from './browser';
import { invoice } from './data';
import { all, dialogs, isPublic, signedIn } from './routes';

/**
 * axe's label-content-name-mismatch is replaced by the check below. A card here is one button read as one sentence
 * (CARDS.md, CARD-05): it holds the same words as the screen in another order, which the rule reports. What someone
 * who speaks to the computer needs is that the name has the title they see.
 */
const serious = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page } as never)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
    .disableRules(['label-content-name-mismatch'])
    .analyze();
  const nameless = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button[aria-label], a[aria-label]')].filter((e) => e.checkVisibility()).flatMap((e) => {
      const leaf = [...e.querySelectorAll('*'), e].find((c) => c.checkVisibility() && !c.closest('[aria-hidden="true"], .sr-only') && [...c.childNodes].some((n) => n.nodeType === 3 && /[a-z]/i.test(n.textContent!)));
      const words = (t: string) => t.toLowerCase().replace(/\s+/g, ' ').trim();
      return leaf && !words(e.ariaLabel!).includes(words(leaf.textContent!)) ? [`"${e.ariaLabel}" does not hold "${leaf.textContent}"`] : [];
    }));
  return [
    ...violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`),
    ...nameless,
  ];
};

describe('WEB-72, ALL-06, FORM-20 axe finds nothing serious', () => {
  it.each([[390, true], [1280, false]] as const)('on every page at %ipx', async (width, touch) => {
    const s = await start({ width, height: 800, touch });
    const out = await start({ width, height: 800, touch, signedIn: false });
    const wrong: Record<string, string[]> = {};
    for (const [name, path] of all) {
      const { page } = isPublic(name) ? out : s;
      await go(page, path);
      await page.waitForTimeout(300);
      const found = await serious(page);
      if (found.length) wrong[name] = found;
    }
    expect(wrong).toEqual({});
  });

  it.each([[390, true], [1280, false]] as const)('in every dialog at %ipx', async (width, touch) => {
    const s = await start({ width, height: 800, touch });
    const wrong: Record<string, string[]> = {};
    for (const [name, path, clicks] of dialogs) {
      await go(s.page, path);
      for (const c of clicks) await s.page.locator(c).first().click();
      const more = s.page.getByRole('button', { name: 'More details' });
      if (await more.count()) await more.click();
      await s.page.waitForTimeout(300);
      const found = await serious(s.page);
      if (found.length) wrong[name] = found;
    }
    await go(s.page, '/expenses');
    await s.page.locator('#ask-ai-btn').click();
    await dialog(s.page, 'Fiscora AI').waitFor();
    await s.page.waitForTimeout(300);
    const ai = await serious(s.page);
    if (ai.length) wrong.ai = ai;
    if (touch) {
      await s.page.keyboard.press('Escape');
      await s.page.getByRole('button', { name: 'More', exact: true }).click();
      await s.page.waitForTimeout(300);
      const more = await serious(s.page);
      if (more.length) wrong.more = more;
    }
    expect(wrong).toEqual({});
  });
});

it('WEB-74 one h1, no skipped levels, a title of its own', async () => {
  const s = await start();
  const out = await start({ signedIn: false });
  const titles: string[] = [];
  const wrong: Record<string, unknown> = {};
  for (const [name, path] of all) {
    const { page } = isPublic(name) ? out : s;
    await go(page, path);
    const levels = await page.evaluate(() => [...document.querySelectorAll('h1,h2,h3,h4')].filter((h) => h.checkVisibility()).map((h) => Number(h.tagName[1])));
    const skips = levels.some((l, i) => i > 0 && l > levels[i - 1] + 1);
    if (levels.filter((l) => l === 1).length !== 1 || skips) wrong[name] = levels;
    titles.push(await page.title());
  }
  expect(wrong).toEqual({});
  const signedInTitles = titles.slice(0, signedIn.length);
  expect(new Set(signedInTitles).size).toBe(signedInTitles.length);
  expect(titles.every((t) => /Fiscora/.test(t))).toBe(true);
});

it('WEB-73 icon buttons say what they act on, toggles say their state', async () => {
  const s = await start();
  const wrong: string[] = [];
  for (const [name, path] of signedIn) {
    await go(s.page, path);
    const names = await s.page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('main button, main a')].filter((b) => b.checkVisibility() && !b.textContent!.trim()).map((b) => b.getAttribute('aria-label') ?? ''));
    wrong.push(...names.filter((n) => !n || /^(actions|menu|more|button|edit|delete)$/i.test(n)).map((n) => `${name}: "${n}"`));
    const actions = names.filter((n) => n.startsWith('Actions for'));
    if (new Set(actions).size !== actions.length) wrong.push(`${name}: two menus with one name`);
  }
  expect(wrong).toEqual([]);
  await go(s.page, '/expenses');
  expect(await s.page.getByRole('button', { name: 'Actions for BigBasket, ₹1,846.50' }).count()).toBe(1);
  const hide = s.page.locator('#hide-amounts-btn');
  expect(await hide.getAttribute('aria-pressed')).toBe('false');
  await hide.click();
  expect(await hide.getAttribute('aria-pressed')).toBe('true');
  expect(await s.page.getByRole('button', { name: 'Actions for BigBasket', exact: true }).count()).toBe(1);
  expect(await s.page.locator('#expense-filter-review').getAttribute('aria-pressed')).toBe('false');
});

/** Presses Tab until [selector] has the focus, checking that each stop can be seen. */
async function tabTo(page: Page, selector: string, max = 90) {
  for (let i = 0; i < max; i++) {
    const at = await page.evaluate((sel) => {
      const el = document.activeElement as HTMLElement;
      if (el === document.body) return { here: false, seen: true, name: 'body' };
      const c = getComputedStyle(el);
      const wrap = el.closest('label, span.relative');
      // The calendar button inside a date field: the page cannot measure its ring, which was checked by eye.
      const inner = el.matches('input[type^="date"], input[type="month"]') && !el.matches(':focus');
      const seen = c.outlineStyle !== 'none' || parseFloat(c.borderBottomWidth) >= 2 || (!!wrap && getComputedStyle(wrap).outlineStyle !== 'none') || inner;
      return { here: el.matches(sel), seen, name: el.getAttribute('aria-label') ?? el.id ?? el.tagName };
    }, selector);
    expect(at.seen, `focus on ${at.name} cannot be seen`).toBe(true);
    if (at.here) return;
    await page.keyboard.press('Tab');
  }
  throw new Error(`Tab does not reach ${selector}`);
}

it('WEB-70, FORM-20 with the keyboard only: add, filter, approve, edit, delete, repay and ask', async () => {
  const s = await start();
  const { page } = s;
  const key = (k: string) => page.keyboard.press(k);
  await go(page, '/expenses');
  await tabTo(page, '#add-expense-btn');
  await key('Enter');
  await dialog(page).waitFor();
  await page.keyboard.type('460');
  await tabTo(page, '#expense-merchant');
  await page.keyboard.type('Keyboard shop');
  await tabTo(page, '#expense-submit-btn');
  await key('Enter');
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await settled(page);
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('add-expense-btn');
  expect(s.api.expenses.filter((e) => e.merchant === 'Keyboard shop').length).toBe(1);

  await tabTo(page, 'button[aria-label^="Actions for Keyboard shop"]');
  await key('Enter');
  expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('Edit');
  await key('Enter');
  await dialog(page).waitFor();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('470');
  await key('Enter');
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await settled(page);
  expect(s.api.expenses.find((e) => e.merchant === 'Keyboard shop')!.amount).toBe(470);

  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await tabTo(page, 'button[aria-label^="Actions for Keyboard shop"]');
  await key('Enter');
  await key('End');
  await key('Enter');
  await page.getByRole('alertdialog').waitFor();
  await key('Tab');
  await key('Enter');
  await page.getByText('Transaction deleted').waitFor();
  expect(s.api.expenses.some((e) => e.merchant === 'Keyboard shop')).toBe(false);

  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await tabTo(page, '#expense-filter-review');
  await key('Space');
  await settled(page);
  await page.locator('#approve-all-btn').waitFor();
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await tabTo(page, '#approve-all-btn');
  await key('Enter');
  await key('Tab');
  await key('Enter');
  await page.getByText('1 transaction approved').waitFor();

  await go(page, '/loans');
  await tabTo(page, 'button[aria-label^="Record repayment: HDFC"]');
  await key('Enter');
  await tabTo(page, '#repayment-submit-btn');
  await key('Enter');
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  expect(s.api.calls(/repayments$/).length).toBe(1);

  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await tabTo(page, '#ask-ai-btn');
  await key('Enter');
  await dialog(page, 'Fiscora AI').waitFor();
  await page.keyboard.type('How much did I spend?');
  await key('Enter');
  await page.getByText('You spent ₹57,370 this month.').waitFor();
});

describe('WEB-71 focus and Escape', () => {
  it.each(dialogs)('%s: goes in, stays in and comes back', async (_, path, clicks) => {
    const s = await start({ width: 1100 });
    const { page } = s;
    await go(page, path);
    const opener = page.locator(clicks[0]).first();
    await opener.focus();
    await page.keyboard.press('Enter');
    const top = page.locator('[role="dialog"], [role="alertdialog"]').last();
    await top.waitFor();
    const inside = () => top.evaluate((d) => d.contains(document.activeElement));
    expect(await inside()).toBe(true);
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press(i < 15 ? 'Tab' : 'Shift+Tab');
      expect(await inside()).toBe(true);
    }
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');
    await page.keyboard.press('Escape');
    await page.locator('[role="dialog"], [role="alertdialog"]').waitFor({ state: 'detached' });
    expect(await opener.evaluate((e) => e === document.activeElement)).toBe(true);
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
  });

  it('Escape closes only the top one; menus and the AI panel give the focus back', async () => {
    const s = await start();
    const { page } = s;
    await go(page, '/expenses');
    await page.locator('#add-expense-btn').click();
    await page.locator('#expense-category-all').click();
    await dialog(page, 'Category').waitFor();
    await page.keyboard.press('Escape');
    await dialog(page, 'Category').waitFor({ state: 'detached' });
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('expense-category-all');
    expect(await dialog(page, 'Add transaction').count()).toBe(1);
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    const actions = page.getByRole('button', { name: /^Actions for BigBasket/ });
    await actions.click();
    await page.keyboard.press('Escape');
    expect(await page.getByRole('menu').count()).toBe(0);
    expect(await actions.evaluate((e) => e === document.activeElement)).toBe(true);
    await page.locator('#ask-ai-btn').click();
    await dialog(page, 'Fiscora AI').waitFor();
    await page.keyboard.press('Escape');
    await dialog(page, 'Fiscora AI').waitFor({ state: 'detached' });
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('ask-ai-btn');
  });
});

it('WEB-75 results are announced and errors belong to their field', async () => {
  const s = await start();
  await go(s.page, '/loans');
  await s.page.locator('#add-loan-btn').click();
  await s.page.locator('#loan-submit-btn').click();
  const field = s.page.locator('#loan-principal');
  expect([await field.getAttribute('aria-invalid'), await field.getAttribute('aria-describedby')]).toEqual(['true', 'loan-principal-note']);
  await field.fill('100');
  await s.page.locator('#loan-name').fill('Kiran');
  s.api.on('POST /loans', { status: 500, body: { message: 'x' } }, 1);
  await s.page.locator('#loan-submit-btn').click();
  await dialog(s.page).getByRole('alert').filter({ hasText: "Couldn't save" }).waitFor();
  await s.page.locator('#loan-submit-btn').click();
  const toast = s.page.locator('[aria-live="polite"], [role="status"]').filter({ hasText: /added|saved/i }).last();
  await toast.waitFor();
});

describe('print', () => {
  const pages = async (page: Page) => (await page.pdf({ preferCSSPageSize: true })).toString('latin1').match(/\/Type\s*\/Page[^s]/g)!.length;

  it('WEB-76 Month review on A4', async () => {
    const s = await start();
    await go(s.page, '/review');
    await s.page.locator('main .recharts-surface').first().waitFor();
    const titles = await s.page.locator('main section h2').allInnerTexts();
    await s.page.emulateMedia({ media: 'print' });
    expect(await s.page.locator('main button:visible, nav:visible, aside:visible, #ask-ai-btn:visible').count()).toBe(0);
    expect(await s.page.locator('main section h2:visible').allInnerTexts()).toEqual(titles);
    expect(titles.length).toBeGreaterThan(3);
    const split = await s.page.locator('main .card').evaluateAll((l) => l.filter((c) => getComputedStyle(c).breakInside !== 'avoid' && c.getBoundingClientRect().height < 500).length);
    expect(split).toBe(0);
    expect(await pages(s.page)).toBeLessThanOrEqual(4);
  });

  it.each([[1, 1280, false], [40, 1280, false], [40, 390, false], [40, 390, true], [1, 390, true]] as const)('WEB-77 an invoice of %i lines from %ipx, hidden %s', async (lines, width, hidden) => {
    const s: Session = await start({ width, height: 800, touch: width < 700, hidden });
    s.api.invoice = invoice(lines);
    await go(s.page, '/customers/invoices/i1');
    // The window's own print dialog cannot open here; what the page does before and after it can.
    await s.page.evaluate(() => {
      window.print = () => {
        (window as unknown as { printed: boolean }).printed = true;
        window.dispatchEvent(new Event('beforeprint'));
      };
    });
    if (hidden) expect(await s.page.locator('#invoice-sheet').innerText()).not.toMatch(/₹\s?\d/);
    await s.page.locator('#print-btn').click();
    if (hidden) {
      await s.page.getByText('Amounts are hidden on screen. They will be printed.').waitFor();
      expect(await s.page.evaluate(() => (window as unknown as { printed?: boolean }).printed)).toBeUndefined();
      await s.page.getByRole('alertdialog').getByRole('button').last().click();
    }
    await s.page.waitForFunction(() => (window as unknown as { printed?: boolean }).printed);
    await s.page.emulateMedia({ media: 'print' });
    const sheet = s.page.locator('#invoice-sheet');
    expect(await sheet.locator('table:visible tbody tr').count()).toBeGreaterThanOrEqual(lines);
    expect(await sheet.locator('thead').first().evaluate((e) => getComputedStyle(e).display)).toBe('table-header-group');
    expect(await text(sheet)).toContain(lines === 1 ? '₹2,626.06' : '₹1,05,042.4');
    expect(await s.page.locator('main button:visible, nav:visible').count()).toBe(0);
    const n = await pages(s.page);
    if (lines === 1) expect(n).toBe(1);
    else expect(n).toBeGreaterThan(1);
    if (process.env.E2E_PDF && lines === 40 && width === 390) await s.page.pdf({ preferCSSPageSize: true, path: process.env.E2E_PDF });
  });
});
