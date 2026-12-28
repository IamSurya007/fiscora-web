import type { Page } from 'playwright-core';
import { describe, expect, it } from 'vitest';
import { dialog, go, overflow, start, type Options, type Session } from './browser';
import { NOW } from './data';
import { all, dialogs, isPublic } from './routes';


const panel = (s: Session) => dialog(s.page, 'Fiscora AI');
const box = (s: Session) => s.page.getByRole('textbox', { name: 'Ask a question' });
const send = (s: Session) => s.page.getByRole('button', { name: 'Send question' });
async function openAi(options: Options = {}) {
  const s = await start(options);
  await go(s.page, '/dashboard');
  await s.page.locator('#ask-ai-btn').click();
  await box(s).waitFor();
  return s;
}
const ask = async (s: Session, q = 'How much did I spend?') => {
  await box(s).fill(q);
  await box(s).press('Enter');
};
const chats = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `c${i}`, title: `Chat ${i}`, lastMessageAt: NOW, preview: `Question ${i}` }));

const TABLE = `| ${Array.from({ length: 8 }, (_, i) => `Column ${i}`).join(' | ')} |\n|${'---|'.repeat(8)}\n${Array.from({ length: 60 }, (_, r) => `| ${Array.from({ length: 8 }, (_, c) => `Row ${r} value ${c}`).join(' | ')} |`).join('\n')}`;

describe('answers', () => {
  it.each([[320, true], [1280, false]] as const)('WEB-80, WEB-81 a wide table, a very long answer, one long word and code at %ipx', async (width, touch) => {
    const s = await openAi({ width, height: 700, touch });
    for (const answer of [TABLE, 'word '.repeat(5000), 'x'.repeat(3000), `\`\`\`\n${'const a = 1; '.repeat(60)}\n\`\`\``]) {
      s.api.answer = answer;
      await ask(s);
      await s.page.waitForFunction((n) => document.querySelectorAll('[role="log"] > div').length === n, s.api.calls('POST /rag/ask').length * 2);
      expect(await overflow(s.page)).toBeLessThanOrEqual(0);
      const side = await panel(s).evaluate((p) => {
        const log = p.querySelector('[role="log"]')!.parentElement!;
        return [p.scrollWidth - p.clientWidth, log.scrollWidth - log.clientWidth];
      });
      expect(Math.max(...side)).toBeLessThanOrEqual(0);
    }
    const table = panel(s).locator('table').first();
    expect(await table.evaluate((t) => t.parentElement!.scrollWidth > t.parentElement!.clientWidth)).toBe(true);
  });

  it('WEB-82 nothing in an answer runs or loads', async () => {
    const s = await openAi();
    s.api.answer = 'Hi <script>window.hacked = 1</script><iframe src="https://evil.example"></iframe>\n\n![x](https://evil.example/x.png)\n\n[click](javascript:window.hacked=2) <img src=x onerror="window.hacked=3">\n\n[site](https://example.com)';
    await ask(s);
    await panel(s).getByText('Hi').first().waitFor();
    await s.page.waitForTimeout(500);
    expect(await panel(s).locator('iframe, script, img').count()).toBe(0);
    expect(await panel(s).locator('a[href^="javascript"]').count()).toBe(0);
    expect(await s.page.evaluate(() => (window as unknown as { hacked?: number }).hacked)).toBeUndefined();
    expect(s.outside).toEqual([]);
  });
});

describe('asking', () => {
  it('WEB-83 a failed answer keeps the question and can be tried again', async () => {
    const s = await openAi();
    for (const reply of [{ status: 500, body: { message: 'Error: boom at x.ts:3' } }, { down: true }, { status: 429, body: { message: 'ThrottlerException' } }]) {
      s.api.on('POST /rag/ask', reply, 1);
      const before = await panel(s).getByText('You spent ₹57,370').count();
      await ask(s, 'What did I spend on tea?');
      const alert = panel(s).getByRole('alert');
      await alert.waitFor();
      expect(await alert.innerText()).not.toMatch(/boom|Throttler|undefined/);
      expect(await panel(s).getByText('What did I spend on tea?').last().isVisible()).toBe(true);
      await alert.getByRole('button', { name: 'Try again' }).click();
      await alert.waitFor({ state: 'detached' });
      expect(await panel(s).getByText('You spent ₹57,370').count()).toBe(before + 1);
    }
    expect(await panel(s).getByText('What did I spend on tea?').count()).toBe(3);
  });

  it('WEB-84 2, 3, 500 and 501 characters', async () => {
    const s = await openAi();
    const note = s.page.locator('#ai-note');
    for (const [n, ok] of [[2, false], [3, true], [500, true], [501, false]] as const) {
      await box(s).fill('a'.repeat(n));
      expect([n, await send(s).isEnabled()]).toEqual([n, ok]);
      expect((await note.innerText()) !== '').toBe(!ok);
      if (!ok) await box(s).press('Enter');
    }
    expect(s.api.calls('POST /rag/ask')).toEqual([]);
    expect(await note.innerText()).toBe('Use at most 500 characters. This is 501.');
  });

  it('WEB-85 Enter twice asks once, and an answer stays in its own chat', async () => {
    const s = await openAi();
    s.api.chats = chats(2);
    s.api.on('POST /rag/ask', { delay: 900 });
    await box(s).fill('How much did I spend?');
    await box(s).press('Enter');
    await box(s).press('Enter');
    await panel(s).getByRole('button', { name: 'Chat history' }).click();
    await panel(s).getByRole('button', { name: /^Chat 1/ }).click();
    s.api.answer = 'You spent ₹57,370 this month.';
    await s.page.waitForTimeout(1300);
    expect(s.api.calls('POST /rag/ask').length).toBe(1);
    expect(await panel(s).locator('[role="log"] > div').count()).toBe(2);
  });
});

it('WEB-86 120 chats by keyboard: older ones, rename and delete', async () => {
  const s = await openAi();
  s.api.chats = chats(120);
  const { page } = s;
  await panel(s).getByRole('button', { name: 'Chat history' }).focus();
  await page.keyboard.press('Enter');
  await panel(s).getByRole('button', { name: /^Chat 0/ }).waitFor();
  for (let i = 0; i < 3; i++) {
    const older = panel(s).getByRole('button', { name: 'Load older chats' });
    await older.focus();
    await page.keyboard.press('Enter');
    await panel(s).getByRole('button', { name: new RegExp(`^Chat ${30 * (i + 1)}`) }).waitFor();
  }
  await panel(s).getByRole('button', { name: /^Chat 119/ }).waitFor();
  const menu = panel(s).getByRole('button', { name: 'Actions for Chat 119' });
  expect(await menu.evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
  await menu.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('menuitem', { name: 'Rename' }).press('Enter');
  await page.keyboard.press('Control+A');
  await page.keyboard.type('Oldest');
  await page.keyboard.press('Enter');
  await panel(s).getByRole('button', { name: 'Actions for Oldest' }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('menuitem', { name: 'Delete' }).press('Enter');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).press('Enter');
  await panel(s).getByRole('button', { name: 'Actions for Oldest' }).waitFor({ state: 'detached' });
  expect(s.api.chats.length).toBe(119);
  await panel(s).getByRole('button', { name: /^Chat 3/ }).first().press('Enter');
  await panel(s).getByText('You spent ₹57,370 this month.').waitFor();
});

/** Everything a person or a screen reader could find in the page, except what is being typed. */
const readable = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.nodeType === 3) {
        if (n.parentElement!.closest('script, style, noscript')) continue;
        // React splits one sentence into several text nodes.
        if (n.previousSibling?.nodeType === 3) out[out.length - 1] += n.textContent!;
        else out.push(n.textContent!);
      } else for (const a of ['aria-label', 'title', 'aria-valuetext', 'aria-valuenow', 'alt', 'aria-description']) if ((n as Element).hasAttribute(a)) out.push(`${a}=${(n as Element).getAttribute(a)}`);
    }
    return out.join('\n');
  });
/**
 * Rupee amounts, figures with Indian commas, and percentages of a budget or a gain. Rates (GST, TDS, interest, tax
 * instalments) and the shares of Month review give no amount away, and DESIGN 2 does not hide them.
 */
const RATE = /GST \d+%|% TDS|% a year|% if left empty|% presumptive|% in all|\(\d+%\)|^\d+(?:\.\d+)?%$|% (?:of (?:income|spending)|more than|less than)/;
const leaks = (t: string) => [
  ...(t.match(/₹\s?-?\d[\d,.]*|\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?(?: lakh| crore|[KL]\b)/g) ?? []),
  ...(t.match(/[^\n]*\d+(?:\.\d+)?\s?%[^\n]*/g) ?? []).filter((m) => !RATE.test(m)),
];

describe('ALL-03, ALL-04, CARD-03 with amounts hidden', () => {
  it('no page shows or says an amount', async () => {
    const s = await start({ hidden: true });
    const wrong: Record<string, string[]> = {};
    for (const [name, path] of all.filter(([n]) => !isPublic(n))) {
      await go(s.page, path);
      await s.page.waitForTimeout(150);
      const found = leaks(await readable(s.page));
      if (found.length) wrong[name] = found;
      if (name === 'dashboard') expect(await readable(s.page)).toContain('Amount hidden');
    }
    expect(wrong).toEqual({});
  });

  it('no card, sheet or form does', async () => {
    const s = await start({ hidden: true, width: 390, touch: true });
    const wrong: Record<string, string[]> = {};
    for (const [name, path, clicks] of dialogs) {
      await go(s.page, path);
      for (const c of clicks) await s.page.locator(c).first().click();
      const found = leaks(await readable(s.page));
      if (found.length) wrong[name] = found;
    }
    expect(wrong).toEqual({});
  });

  it('charts, tooltips and messages do not either; fields still work; money bars are empty and time bars stay', async () => {
    const s = await start({ hidden: true });
    for (const path of ['/networth', '/review']) {
      await go(s.page, path);
      const chart = s.page.locator('main .recharts-surface').first();
      await chart.hover({ position: { x: 200, y: 60 } });
      await s.page.waitForTimeout(200);
      expect(leaks(await readable(s.page))).toEqual([]);
    }
    await go(s.page, '/expenses');
    await s.page.locator('#add-expense-btn').click();
    await s.page.locator('#expense-amount').fill('1234');
    expect(await s.page.locator('#expense-amount').inputValue()).toBe('1,234');
    await s.page.locator('#expense-submit-btn').click();
    await s.page.getByText(/spent, added to/).waitFor();
    expect(leaks(await readable(s.page))).toEqual([]);
    await go(s.page, '/budgets');
    const bars = await s.page.getByRole('progressbar').evaluateAll((l) => l.map((b) => [b.getAttribute('aria-valuenow'), [...b.children].reduce((w, c) => w + c.getBoundingClientRect().width, 0)]));
    expect(bars.every(([v, w]) => v === null && w === 0)).toBe(true);
    await go(s.page, '/investments');
    expect(await s.page.getByRole('progressbar', { includeHidden: true }).evaluateAll((l) => l.some((b) => b.firstElementChild!.getBoundingClientRect().width > 0))).toBe(true);
  });

  it('WEB-87 an old chat is covered until asked for', async () => {
    const s = await start({ hidden: true });
    s.api.chats = [{ ...chats(1)[0], title: 'Did I spend ₹57,370?', preview: 'You spent ₹57,370' }];
    await go(s.page, '/dashboard');
    await s.page.locator('#ask-ai-btn').click();
    await panel(s).getByRole('button', { name: 'Chat history' }).click();
    await panel(s).getByRole('button', { name: /^Did I spend/ }).waitFor();
    expect(leaks(await readable(s.page))).toEqual([]);
    await panel(s).getByRole('button', { name: /^Did I spend/ }).click();
    await panel(s).getByText('This answer may show amounts.').waitFor();
    expect(leaks(await readable(s.page))).toEqual([]);
    await panel(s).getByRole('button', { name: 'Show' }).last().click();
    await panel(s).getByText('You spent ₹57,370 this month.').waitFor();
  });
});

