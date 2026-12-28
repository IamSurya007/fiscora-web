import { mkdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cut, go, overflow, start } from './browser';
import { all, dialogs, isPublic } from './routes';

/** Pictures of every page for a person to look at. Only with E2E_SHOTS=<folder>. */
const folder = process.env.E2E_SHOTS;
const main = ['dashboard', 'transactions', 'budgets', 'investments', 'loans', 'settings'];

describe.runIf(folder)('pictures', () => {
  for (const [name, path] of all) {
    for (const width of main.includes(name) ? [390, 768, 1280] : [390, 1280]) {
      it(`${name} at ${width}`, async () => {
        mkdirSync(folder!, { recursive: true });
        const s = await start({ width, height: width < 700 ? 844 : 900, touch: width < 1000, signedIn: !isPublic(name) });
        await go(s.page, path);
        await s.page.waitForTimeout(500);
        await s.page.screenshot({ path: `${folder}/${name}-${width}.png`, fullPage: true });
        expect(s.errors).toEqual([]);
        expect(await overflow(s.page)).toBeLessThanOrEqual(0);
        expect(await cut(s.page)).toEqual([]);
      });
    }
  }

  for (const [name, path, clicks] of dialogs) {
    for (const width of [390, 1280]) {
      it(`${name} at ${width}`, async () => {
        const s = await start({ width, height: width < 700 ? 844 : 900, touch: width < 700 });
        await go(s.page, path);
        for (const c of clicks) await s.page.locator(c).first().click();
        await s.page.waitForTimeout(600);
        await s.page.screenshot({ path: `${folder}/dialog-${name.replaceAll(' ', '-')}-${width}.png` });
        expect(s.errors).toEqual([]);
        expect(await cut(s.page)).toEqual([]);
      });
    }
  }
});
