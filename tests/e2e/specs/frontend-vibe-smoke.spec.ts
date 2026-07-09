import { test, expect } from '@playwright/test';

test('stream list page loads and shows streams', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Elcathon|Offer|Stream/i);
  await page.waitForSelector('p-table, table, .stream-card, p-card', { timeout: 10000 });
});

test('navigate to stream detail', async ({ page }) => {
  await page.goto('/');
  await page.locator('a, button, tr').first().click();
  await page.waitForURL(/\/stream\//);
});

test('admin page loads', async ({ page }) => {
  await page.goto('/admin/users');
  await page.waitForURL(/\/admin/);
  await page.waitForSelector('p-table, table, .user-card, .admin-page', { timeout: 10000 });
});

test('admin users page shows user table', async ({ page }) => {
  await page.goto('/admin/users');
  await page.waitForSelector('p-table, table', { timeout: 10000 });
  const text = await page.textContent('body');
  expect(text).toContain('admin');
});
