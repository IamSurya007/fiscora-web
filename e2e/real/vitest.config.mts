import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/** The web against the real API code (../fiscora-api) on a throwaway Postgres. */
const root = fileURLToPath(new URL('../../', import.meta.url));

export default defineConfig({
  root,
  resolve: { alias: { '@': root } },
  test: {
    environment: 'node',
    include: ['e2e/real/*.spec.ts'],
    globalSetup: ['e2e/setup.ts', 'e2e/real/setup.ts'],
    testTimeout: 90_000,
    hookTimeout: 60_000,
    maxWorkers: 2,
  },
});
