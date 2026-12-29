import { existsSync } from 'node:fs';
import { chromium, type Browser, type BrowserContext, type BrowserContextOptions, type Locator, type Page } from 'playwright-core';
import { afterAll, afterEach, beforeAll, expect } from 'vitest';
import { API, WEB } from './config';
import { NOW } from './data';
import { MockApi } from './mock';

const paths = [
  process.env.E2E_BROWSER,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
];

let browser: Browser;
beforeAll(async () => {
  const executablePath = paths.find((p) => p && existsSync(p));
  if (!executablePath) throw new Error('No Chrome or Edge found. Set E2E_BROWSER to one.');
  browser = await chromium.launch({ executablePath });
});
afterAll(() => browser?.close());

export interface Options extends BrowserContextOptions {
  width?: number;
  height?: number;
  touch?: boolean;
  signedIn?: boolean;
  now?: string;
  hidden?: boolean;
  api?: MockApi;
  /** Send requests to a real API on this machine, signed in as [uid]. Rules on [api] still apply. */
  real?: { url: string; uid: string };
}

export interface Session {
  page: Page;
  api: MockApi;
  context: BrowserContext;
  /** Requests that would have left this machine; they are blocked. */
  outside: string[];
  errors: string[];
  auth: { refresh: 'ok' | 'fail'; refreshes: number };
}

const open: Session[] = [];

afterEach(async () => {
  for (const s of open.splice(0)) {
    await s.context.close();
    expect(s.outside, 'requests that left the machine').toEqual([]);
  }
});

const user = {
  uid: 'e2e-user', email: 'asha.nair@example.com', displayName: 'Asha Nair', emailVerified: true, isAnonymous: false, providerData: [],
  createdAt: String(Date.parse('2024-12-03T06:00:00Z')), lastLoginAt: String(Date.parse(NOW)), apiKey: 'e2e-key', appName: '[DEFAULT]',
};

/** A browser window with its own API. The user exists only here: Firebase's stored session is made up and its servers are answered by the test. */
export async function start({ width = 1280, height = 900, touch, signedIn = true, now = NOW, hidden, api = new MockApi(), real, ...rest }: Options = {}): Promise<Session> {
  const context = await browser.newContext({
    baseURL: WEB, viewport: { width, height }, hasTouch: touch, isMobile: touch, locale: 'en-IN', timezoneId: 'Asia/Kolkata', reducedMotion: 'reduce', ...rest,
  });
  context.setDefaultTimeout(8000);
  const s: Session = { page: undefined as unknown as Page, api, context, outside: [], errors: [], auth: { refresh: 'ok', refreshes: 0 } };
  const token = real?.uid ?? 'e2e-token';
  const expirationTime = Date.parse(now) + 3_600_000 * 24;

  await context.route('**/*', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin === WEB || url.protocol === 'data:' || url.protocol === 'blob:') return route.fallback();
    if (url.origin === API) {
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
      const headers = { 'access-control-allow-origin': '*' };
      const asked = { method: req.method(), path: url.pathname, query: Object.fromEntries(url.searchParams), body: req.postDataJSON() };
      if (real) {
        const rule = api.ruleFor(asked);
        const { authorization, 'content-type': type } = req.headers();
        const response = await fetch(real.url + url.pathname + url.search, {
          method: req.method(), headers: { ...(authorization && { authorization }), ...(type && { 'content-type': type }) }, body: req.postData(),
        }).catch(() => null);
        if (!response || rule?.lost) return route.abort('connectionreset').catch(() => {});
        return route.fulfill({ status: response.status, body: Buffer.from(await response.arrayBuffer()), contentType: response.headers.get('content-type') ?? undefined, headers }).catch(() => {});
      }
      const reply = api.handle(asked);
      if (reply.delay) await new Promise((r) => setTimeout(r, reply.delay));
      if (reply.lost || reply.down) return route.abort('connectionreset').catch(() => {});
      return route.fulfill({ status: reply.status ?? 200, json: reply.body ?? {}, headers }).catch(() => {});
    }
    if (url.hostname === 'identitytoolkit.googleapis.com') {
      if (url.pathname.endsWith('accounts:lookup')) return route.fulfill({ json: { users: [{ localId: user.uid, email: user.email, displayName: user.displayName, emailVerified: true, createdAt: user.createdAt, lastLoginAt: user.lastLoginAt }] } });
      return route.fulfill({ status: 400, json: { error: { code: 400, message: 'INVALID_LOGIN_CREDENTIALS' } } });
    }
    if (url.hostname === 'securetoken.googleapis.com') {
      s.auth.refreshes++;
      return s.auth.refresh === 'ok'
        ? route.fulfill({ json: { access_token: token, id_token: token, expires_in: '3600', refresh_token: 'r', user_id: user.uid } })
        : route.fulfill({ status: 400, json: { error: { code: 400, message: 'TOKEN_EXPIRED' } } });
    }
    // The landing page asks GitHub for the newest app version.
    if (url.hostname === 'api.github.com') return route.fulfill({ json: { tag_name: 'v1.3.0+9', assets: [{ name: 'fiscora.apk', browser_download_url: 'https://github.com/x/fiscora.apk' }] } });
    s.outside.push(req.url());
    return route.abort();
  });

  if (signedIn) {
    await context.addCookies([{ name: 'fiscora-session', value: '1', url: WEB }]);
    await context.addInitScript(
      ({ u, exp, t }) => {
        // Once: after a real sign-out the next page must stay signed out.
        if (location.protocol === 'about:' || sessionStorage.getItem('e2e-seeded')) return;
        sessionStorage.setItem('e2e-seeded', '1');
        localStorage.setItem('firebase:authUser:e2e-key:[DEFAULT]', JSON.stringify({ ...u, stsTokenManager: { refreshToken: 'r', accessToken: t, expirationTime: exp } }));
      },
      { u: user, exp: expirationTime, t: token },
    );
  }
  if (hidden) await context.addInitScript(() => localStorage.setItem('fiscora.hideAmounts', '1'));
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(now));
  page.on('pageerror', (e) => s.errors.push(e.message));
  s.page = page;
  open.push(s);
  return s;
}

/** Opens an address and waits until its data is on screen. */
export async function go(page: Page, path: string) {
  await page.goto(path);
  await settled(page);
}
export async function settled(page: Page) {
  await page.locator('h1').first().waitFor({ state: 'attached' });
  await page.waitForFunction(() => !document.querySelector('[aria-label="Loading"], [aria-busy="true"], main .skeleton') && !!document.querySelector('h1'));
}

/** The browser says it is offline and nothing answers. */
export async function offline(s: Session, on = true) {
  await s.context.setOffline(on);
  if (on) s.api.on(/./, { down: true });
  else s.api.reset();
}

export const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Text that is cut off without the three dots that say so. */
export const cut = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.tnum, .fit > *, button, h1, h2, h3')]
      .filter((el) => el.getClientRects().length && !el.closest('.sr-only, select, [aria-hidden="true"]') && getComputedStyle(el).textOverflow !== 'ellipsis' && !el.closest('.truncate'))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        const box = el.closest('.card, [role="dialog"]')?.getBoundingClientRect();
        const scroller = el.closest('.thin-scroll, .overflow-x-auto');
        return !scroller && box && r.width > 1 && (r.right > box.right + 1 || r.left < box.left - 1);
      })
      .map((el) => el.textContent!.trim().slice(0, 60)),
  );

export const dialog = (page: Page, name?: string | RegExp): Locator => page.getByRole('dialog', name ? { name } : undefined).last();
export const text = (l: Locator) => l.innerText().then((t) => t.replace(/\s+/g, ' ').trim());
export const focused = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.id || document.activeElement?.textContent || '');
