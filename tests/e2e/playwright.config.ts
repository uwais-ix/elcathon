import { defineConfig, devices } from '@playwright/test';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const apiPort = process.env.E2E_API_PORT ?? '8080';
const rendererPort = process.env.E2E_RENDERER_PORT ?? '8090';
const frontendPort = process.env.E2E_FRONTEND_PORT ?? '4200';
const apiUrl = process.env.E2E_API_URL ?? `http://127.0.0.1:${apiPort}`;
const rendererUrl = process.env.E2E_RENDERER_URL ?? `http://127.0.0.1:${rendererPort}`;
const frontendUrl = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${frontendPort}`;
const reuseExistingServer = process.env.E2E_REUSE_SERVERS === 'true';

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
    baseURL: frontendUrl,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: /(public-api|stream-studio-api)\.spec\.ts/,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'api',
      testMatch: /(public-api|stream-studio-api)\.spec\.ts/,
      use: { baseURL: apiUrl },
    },
  ],
  webServer: [
    {
      name: 'Spring',
      command: `FASTAPI_BASE_URL=${rendererUrl} ./mvnw spring-boot:run -Dspring-boot.run.profiles=e2e -Dspring-boot.run.arguments=--server.port=${apiPort}`,
      cwd: join(repositoryRoot, 'apps/api-spring'),
      url: `${apiUrl}/actuator/health`,
      timeout: 180_000,
      reuseExistingServer,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      name: 'Renderer',
      command: `uv run uvicorn app.main:app --host 127.0.0.1 --port ${rendererPort}`,
      cwd: join(repositoryRoot, 'apps/docgen-fastapi'),
      url: `${rendererUrl}/health`,
      timeout: 90_000,
      reuseExistingServer,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      name: 'Angular',
      command: `ELCATHON_API_URL=${apiUrl} npm run start -- --host 127.0.0.1 --port ${frontendPort}`,
      cwd: join(repositoryRoot, 'apps/frontend-vibe'),
      url: frontendUrl,
      timeout: 180_000,
      reuseExistingServer,
      stdout: 'ignore',
      stderr: 'pipe',
    },
  ],
});
