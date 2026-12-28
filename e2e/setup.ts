import { execSync, spawn, type ChildProcess } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { MockApi } from './mock';
import { API, API_PORT, WEB, WEB_PORT } from './config';

/**
 * Builds the site against the mock API and serves it. The real environment
 * decides over .env files, so a live address in .env.local is never used; every
 * value below is made up. Set E2E_SKIP_BUILD=1 to use the last such build.
 */
const env = {
  ...process.env,
  NODE_ENV: 'production' as const,
  NEXT_TELEMETRY_DISABLED: '1',
  NEXT_PUBLIC_API_URL: API,
  NEXT_PUBLIC_RAG_API_URL: API,
  NEXT_PUBLIC_ORBIT_WS_URL: 'ws://127.0.0.1:4019',
  NEXT_PUBLIC_FIREBASE_API_KEY: 'e2e-key',
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: 'e2e.invalid',
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'e2e',
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: 'e2e.invalid',
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '1',
  NEXT_PUBLIC_FIREBASE_APP_ID: '1:1:web:1',
  NEXT_PUBLIC_GOOGLE_CLIENT_ID: 'e2e-client',
};

let api: Server;
let web: ChildProcess;

export async function setup() {
  if (!process.env.E2E_SKIP_BUILD || !existsSync('.next/BUILD_ID')) execSync('npx next build', { env, stdio: 'inherit' });

  // Only pages drawn on the server (the public card) reach this; pages in the browser are answered inside each test.
  const mock = new MockApi();
  api = createServer((req, res) => {
    const url = new URL(req.url!, API);
    const { status = 200, body } = mock.handle({ method: req.method!, path: url.pathname, query: Object.fromEntries(url.searchParams), body: null });
    res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
  }).listen(API_PORT, '127.0.0.1');

  web = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(WEB_PORT), '-H', '127.0.0.1'], { env, stdio: ['ignore', 'ignore', 'inherit'] });
  for (let i = 0; ; i++) {
    if (await fetch(`${WEB}/login`).then((r) => r.ok, () => false)) break;
    if (i > 120) throw new Error('The site did not start');
    await new Promise((r) => setTimeout(r, 250));
  }
}

export async function teardown() {
  web?.kill();
  api?.close();
  // This build points at the mock API. Leave nothing behind that could be served by mistake.
  if (!process.env.E2E_KEEP_BUILD && !process.env.E2E_SKIP_BUILD) rmSync('.next', { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
