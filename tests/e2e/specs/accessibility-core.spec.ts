import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

import { actors } from '../fixtures/actors';
import { recordEvidence } from '../fixtures/evidence';
import { SEEDED } from '../fixtures/public-api';
import { expect, test } from '../fixtures/test';
import {
  approveRevision,
  createFeedbackCandidate,
  createOfferReadyForReview,
  evaluateAndAcknowledge,
  exportApprovedRevision,
  promoteCandidate,
  resetPlatform,
} from '../fixtures/workflow';

async function expectAccessibleMain(page: Page, label: string): Promise<void> {
  await expect(page.locator('main'), `${label} exposes a main landmark`).toBeVisible();
  const results = await new AxeBuilder({ page }).include('main').analyze();
  expect(
    results.violations.filter((violation) => ['serious', 'critical'].includes(violation.impact ?? '')),
    `${label} has no serious or critical axe violations`,
  ).toEqual([]);
}

async function activateFocusedLink(page: Page, name: string | RegExp): Promise<void> {
  const link = page.getByRole('link', { name }).first();
  await link.focus();
  await expect(link).toBeFocused();
  await page.keyboard.press('Enter');
}

test('Core governed journeys are operable by keyboard and expose semantic status', async ({
  page,
  request,
  requestAs,
  asActor,
  switchActor,
}, testInfo) => {
  test.setTimeout(150_000);
  recordEvidence(testInfo, ['PW-FR-068', 'PW-SS-SC-010']);
  await resetPlatform(request);

  const review = await createOfferReadyForReview(requestAs, 'Accessible governed response');
  const candidate = await createFeedbackCandidate(requestAs, review);
  const promoted = await promoteCandidate(requestAs, candidate);
  const governed = await evaluateAndAcknowledge(requestAs, promoted);
  const approved = await approveRevision(requestAs, governed);
  const exported = await exportApprovedRevision(requestAs, approved);
  expect(exported.status).toBe('SUCCEEDED');

  await asActor(actors.author);
  await page.goto('/streams');
  await expect(page.getByRole('heading', { name: 'Offer streams' })).toBeVisible();
  await expectAccessibleMain(page, 'Author stream catalog');
  await activateFocusedLink(page, /Create offer from Light maintenance response version 1/);
  await expect(page.getByRole('heading', { name: 'Create offer' })).toBeVisible();
  await expect(page.getByLabel('Offer title')).toBeEditable();
  await expectAccessibleMain(page, 'Author offer form');

  await page.goto(`/offers/${review.offer.id}/workspace`);
  await expect(page.getByRole('heading', { name: 'Active web offer' })).toBeVisible();
  await expect(page.locator('details').filter({ hasText: 'REPLAY' }).first()).toBeVisible();
  await expectAccessibleMain(page, 'Author workspace');
  await activateFocusedLink(page, 'Open revision');
  await expect(page.getByRole('heading', { name: 'Offer revision' })).toBeVisible();
  await expect(page.getByText('SUPPORTED', { exact: true }).first()).toBeVisible();

  await switchActor(actors.reviewer);
  await page.goto(`/offers/${review.offer.id}/governance`);
  await expect(page.getByRole('heading', { name: 'Offer governance' })).toBeVisible();
  await expect(page.getByText('Acknowledged', { exact: true })).toBeVisible();
  await expectAccessibleMain(page, 'Reviewer governance');
  await activateFocusedLink(page, 'Workspace');
  await expect(page.getByRole('heading', { name: 'Offer workspace' })).toBeVisible();

  await switchActor(actors.approver);
  await page.goto(`/offers/${review.offer.id}/exports`);
  await expect(page.getByRole('heading', { name: 'Required package' })).toBeVisible();
  await expect(page.getByText('SUCCEEDED', { exact: true })).toBeVisible();
  await expectAccessibleMain(page, 'Approver exports');
  await activateFocusedLink(page, 'Trace');
  await expect(page.getByRole('heading', { name: 'Offer trace' })).toBeVisible();

  await switchActor(actors.admin);
  await page.goto('/admin/audit');
  await expect(page.getByRole('heading', { name: 'Audit evidence' })).toBeVisible();
  const systemEvent = page.locator('details').filter({ hasText: 'SYSTEM_PROCESS' }).first();
  await systemEvent.locator('summary').click();
  await expect(systemEvent.getByText('SYSTEM_PROCESS', { exact: true })).toBeVisible();
  await expectAccessibleMain(page, 'Admin system audit');
  await activateFocusedLink(page, 'Users');
  await expect(page.getByRole('heading', { name: 'Users and roles' })).toBeVisible();
  await expectAccessibleMain(page, 'Admin role management');

  await page.goto('/admin/streams');
  await expect(page.getByRole('heading', { name: 'Manage streams' })).toBeVisible();
  await expectAccessibleMain(page, 'Admin stream registry');
  await page.goto(`/admin/streams/light_maintenance_response/versions/${SEEDED.streamVersionId}?step=templates`);
  await expect(page.getByRole('heading', { name: 'Templates & Content' })).toBeVisible();
  await expectAccessibleMain(page, 'Stream Studio templates');
  const helpTrigger = page.getByRole('button', { name: 'Help for Stream Studio: Templates & Content' });
  await helpTrigger.click();
  const helpResults = await new AxeBuilder({ page }).include('dialog').analyze();
  expect(helpResults.violations.filter((violation) => ['serious', 'critical'].includes(violation.impact ?? '')))
    .toEqual([]);
  await page.getByRole('dialog').getByRole('button', { name: 'Close help' }).click();

  await switchActor(actors.author);
  await page.goto(`/offers/${review.offer.id}/overview`);
  await expect(page.getByRole('heading', { name: 'Offer overview' })).toBeVisible();
  await expectAccessibleMain(page, 'Offer overview dashboard');
  await page.goto('/admin/streams');
  await expect(page).toHaveURL(/\/error\?code=ACCESS_DENIED/);
  await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('cannot access');
  await expectAccessibleMain(page, 'Wrong-role denial');

  await page.getByRole('link', { name: 'Skip to content' }).focus();
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();
});
