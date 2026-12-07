import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: 'jsdom',
    environmentOptions: { jsdom: { url: 'https://localhost:3000/' } },
    restoreMocks: true,
    setupFiles: ['./tests/setup.ts'],
  },
});
