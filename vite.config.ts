/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { pwaPrecache } from './pwa/precache';

// BASE_PATH is set by the GitHub Pages workflow (e.g. "/go-typing-trainer/").
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), pwaPrecache()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/main.tsx', 'src/evaluation/tla/tla.worker.ts', 'src/test/**', 'src/**/*.test.{ts,tsx}', 'src/sw-register.ts'],
      // Pure logic is held to a higher bar than the UI.
      thresholds: {
        lines: 85,
        'src/domain/**': { lines: 95, branches: 90 },
        'src/capture/**': { lines: 95, branches: 80 },
        'src/storage/**': { lines: 90, branches: 85 },
        'src/sync/**': { lines: 95, branches: 90 },
        'src/evaluation/**': { lines: 90, branches: 75 },
      },
    },
  },
});
