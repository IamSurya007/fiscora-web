import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext { realApi: string }
}

/**
 * Starts the API through its own eval harness: no .env, no credentials, only
 * connections to this machine, and a database that is deleted afterwards.
 */
const apiDir = resolve(process.env.E2E_API_DIR ?? '../fiscora-api');
let server: ChildProcess;
let dir = '';

export async function setup({ provide }: TestProject) {
  if (!existsSync(join(apiDir, 'test/evals/node_modules'))) throw new Error(`Run "npm --prefix test/evals ci" in ${apiDir} first`);
  dir = mkdtempSync(join(process.env.EVAL_TMP ?? tmpdir(), 'fiscora-real-'));
  const file = join(dir, 'address');
  let output = '';
  server = spawn(process.execPath, ['node_modules/jest/bin/jest.js', '--config', 'test/evals/serve.config.js', '--runInBand'], {
    cwd: apiDir, env: { ...process.env, SERVE_FILE: file, NODE_ENV: 'test' }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout!.on('data', (d) => (output += d));
  server.stderr!.on('data', (d) => (output += d));
  for (let i = 0; !existsSync(file) || !readFileSync(file, 'utf8'); i++) {
    if (server.exitCode !== null || i > 600) throw new Error(`The API did not start:\n${output}`);
    await new Promise((r) => setTimeout(r, 250));
  }
  provide('realApi', readFileSync(file, 'utf8'));
}

export async function teardown() {
  if (!dir) return;
  // The API stops by itself once the file is gone, and then its database.
  const ended = new Promise((r) => (server.exitCode === null ? server.once('exit', r) : r(null)));
  rmSync(join(dir, 'address'), { force: true });
  await ended;
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
