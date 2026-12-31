import { defineConfig, devices } from '@playwright/test';

// Runs against the real stack: the Durable Object server (wrangler dev) + Next dev.
// Reuses servers that are already running (e.g. `pnpm dev`).
// Set E2E_BASE_URL to run against a deployed site instead (no local servers are started).
const remote = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: './e2e',
  timeout: 180_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: process.env.CI ? [['list'], ['github']] : [['list']],
  use: {
    baseURL: remote ?? 'http://localhost:3000',
    trace: 'retain-on-failure',
    // The live site's offline-page worker passes everything through, but runs against it stay simpler without one.
    serviceWorkers: 'block',
    // A tap or page load that can't happen (a button that stays disabled, a page that never
    // comes) fails within seconds, naming what it waited for, instead of eating the test's budget.
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },
  projects: [
    { name: 'android', use: { ...devices['Pixel 7'] } },
    { name: 'iphone', use: { ...devices['iPhone 15'] } },
  ],
  webServer: remote
    ? undefined
    : [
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
