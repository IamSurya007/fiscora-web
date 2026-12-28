import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const root = fileURLToPath(new URL('../', import.meta.url));

export default defineConfig({
  root,
  resolve: { alias: { '@': root } },
  test: {
    environment: 'node',
    include: ['e2e/*.spec.ts'],
    globalSetup: 'e2e/setup.ts',
    testTimeout: 90_000,
    hookTimeout: 60_000,
    maxWorkers: 3,
  },
});
