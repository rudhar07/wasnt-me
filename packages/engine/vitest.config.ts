import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // The property-based leak test, clue sweeps, solver and bot games play hundreds of
    // games; they take a few seconds locally but can exceed vitest's 5 s default on CI runners.
    testTimeout: 60_000,
  },
});
