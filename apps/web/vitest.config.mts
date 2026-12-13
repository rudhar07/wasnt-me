import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // The app's `@/` import alias, so component tests can load components that use it.
  resolve: { alias: { '@/': fileURLToPath(new URL('./src/', import.meta.url)) } },
  // Unit tests for pure client logic only; the Playwright specs in e2e/ run on their own.
  test: { include: ['src/**/*.test.ts'] },
});
