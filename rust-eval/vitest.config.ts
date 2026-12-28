import { defineConfig } from 'vitest/config';

// Separate from the app's tests: needs rustc and takes about a minute.
export default defineConfig({
  test: {
    include: ['rust-eval/**/*.check.ts'],
    environment: 'node',
    testTimeout: 120_000,
  },
});
