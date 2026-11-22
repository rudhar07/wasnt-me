import { defineConfig, devices } from '@playwright/test';

// Runs against the real stack: the Durable Object server (wrangler dev) + Next dev.
// Reuses servers that are already running (e.g. `pnpm dev`).
export default defineConfig({
  testDir: './e2e',
  timeout: 180_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'retain-on-failure',
    ...devices['Pixel 7'],
  },
  webServer: [
    {
      command: 'pnpm --filter @wasnt-me/server dev',
      url: 'http://localhost:8787/api/health',
      reuseExistingServer: true,
      cwd: '../..',
      timeout: 120_000,
    },
    {
      command: 'pnpm --filter @wasnt-me/web dev',
      url: 'http://localhost:3000',
      reuseExistingServer: true,
      cwd: '../..',
      timeout: 120_000,
    },
  ],
});
