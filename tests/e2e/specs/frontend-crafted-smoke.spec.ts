import { test, expect } from '@playwright/test';

test('crafted stream list shows streams', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('.stream-card, .card, table', { timeout: 10000 });
  const text = await page.textContent('body');
  expect(text).toContain('light');
});

test('crafted admin page loads', async ({ page }) => {
  await page.goto('/admin');
  await page.waitForURL(/\/admin/);
});

test('crafted admin users page shows users', async ({ page }) => {
  await page.goto('/admin/users');
  await page.waitForSelector('.user-card, table, .admin-page', { timeout: 10000 });
  const text = await page.textContent('body');
  expect(text).toContain('admin');
});
