import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './specs',
  timeout: 30000,
  retries: 1,
  use: {
    baseURL: 'http://localhost:4200',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'vibe',
      use: { baseURL: 'http://localhost:4200' },
    },
    {
      name: 'crafted',
      use: { baseURL: 'http://localhost:4201' },
    },
  ],
});
