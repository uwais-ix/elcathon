import { defineConfig, devices } from '@playwright/test';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

export default defineConfig({
  testDir: './specs',
  timeout: 45_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  workers: 1,
  forbidOnly: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [
        ['line'],
        ['json', { outputFile: 'test-results/results.json' }],
        ['html', { open: 'never' }],
      ]
    : [
        ['list'],
        ['json', { outputFile: 'test-results/results.json' }],
        ['html', { open: 'never' }],
      ],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4200',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: /public-api\.spec\.ts/,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'api',
      testMatch: /public-api\.spec\.ts/,
      use: { baseURL: process.env.E2E_API_URL ?? 'http://127.0.0.1:8080' },
    },
  ],
  webServer: [
    {
      name: 'Spring',
      command: './mvnw spring-boot:run -Dspring-boot.run.profiles=e2e',
      cwd: join(repositoryRoot, 'apps/api-spring'),
      url: 'http://127.0.0.1:8080/actuator/health',
      timeout: 180_000,
      reuseExistingServer: !process.env.CI,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      name: 'Renderer',
      command: 'uv run uvicorn app.main:app --host 127.0.0.1 --port 8090',
      cwd: join(repositoryRoot, 'apps/docgen-fastapi'),
      url: 'http://127.0.0.1:8090/health',
      timeout: 90_000,
      reuseExistingServer: !process.env.CI,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      name: 'Angular',
      command: 'npm run start -- --host 127.0.0.1 --port 4200',
      cwd: join(repositoryRoot, 'apps/frontend-vibe'),
      url: 'http://127.0.0.1:4200',
      timeout: 180_000,
      reuseExistingServer: !process.env.CI,
      stdout: 'ignore',
      stderr: 'pipe',
    },
  ],
});
