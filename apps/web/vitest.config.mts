import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Unit tests for pure client logic only; the Playwright specs in e2e/ run on their own.
  test: { include: ['src/**/*.test.ts'] },
});
