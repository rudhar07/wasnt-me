import { defineConfig } from 'vitest/config';

// Bot simulations (`pnpm --filter @wasnt-me/engine sim`): slow, print numbers, never part of `test`.
export default defineConfig({
  test: { include: ['sim/**/*.sim.ts'], testTimeout: 30 * 60_000, disableConsoleIntercept: true },
});
