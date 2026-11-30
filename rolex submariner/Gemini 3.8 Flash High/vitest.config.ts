import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    exclude: ['benchmarks_temp/**', 'node_modules/**', 'dist/**'],
  },
});

