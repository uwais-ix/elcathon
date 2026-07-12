import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { recordEvidence } from '../fixtures/evidence';
import { actors } from '../fixtures/actors';
import { expect, test } from '../fixtures/test';
import {
  commandHeaders,
  createFeedbackCandidate,
  createOfferReadyForReview,
  expectJson,
  resetPlatform,
  type OfferRecord,
} from '../fixtures/workflow';

const templateFixtureRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../fixtures/templates');
const docxTemplatePath = resolve(templateFixtureRoot, 'maintenance-offer-template.docx');
const xlsxTemplatePath = resolve(templateFixtureRoot, 'maintenance-pricing-template.xlsx');

test('Admin publishes, succeeds, retires, and preserves pinned offers and role history', async ({
  page,
  request,
  requestAs,
  asActor,
  switchActor,
}, testInfo) => {
  test.setTimeout(90_000);
  recordEvidence(testInfo, [
    'PW-FR-002',
    'PW-FR-003',
    'PW-FR-004',
    'PW-FR-005',
    'PW-FR-006',
    'PW-FR-007',
    'PW-FR-058',
    'PW-US6-AS1',
    'PW-US6-AS2',
    'PW-US6-AS3',
    'PW-US6-AS4',
    'PW-US6-AS5',
    'PW-RT-10-S',
    'PW-RT-11-S',
    'PW-RT-12-S',
    'PW-RJ-ADMIN-001',
    'PW-SS-SC-002',
  ]);
  await resetPlatform(request);
  await asActor(actors.admin);
  await page.goto('/admin/streams');
  await expect(page.getByRole('heading', { name: 'Manage streams' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Stream registry filters' })).toBeVisible();
  await expect(page.getByText('light_maintenance_response', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Start blank' }).click();
  const startDialog = page.getByRole('dialog', { name: 'Start a blank stream' });
  await startDialog.getByLabel('Stream name').fill('Facility response');
  await startDialog.getByLabel('Description').fill('A governed facilities maintenance response.');
  await startDialog.getByRole('button', { name: 'Open guided studio' }).click();
  await expect(page.getByRole('heading', { name: 'Stream Studio' })).toBeVisible();
  await expect(page.locator('#main-content')).not.toContainText(/\b(?:JSON|UUID)\b/i);
  const v1Id = new URL(page.url()).pathname.split('/').at(-1)!;
  await expect(page.getByLabel('Stream name')).toHaveValue('Facility response');
  await expect(page.getByLabel('Description')).toHaveValue('A governed facilities maintenance response.');

  const studioNavigation = page.getByRole('navigation', { name: 'Stream Studio steps' });
  await studioNavigation.getByRole('button').filter({ hasText: 'Files Needed' }).click();
  const filesStep = page.getByRole('region', { name: 'Files Needed' });
  await expect(filesStep.getByRole('heading', { name: 'File requirement 1' })).toBeVisible();
  await filesStep.getByLabel('Name').fill('Facility requirements');
  await filesStep.getByLabel('Accepted file type').selectOption('DOCUMENTS');
  await filesStep.getByLabel('Maximum size (MiB)').fill('1');

  await studioNavigation.getByRole('button').filter({ hasText: 'Checks' }).click();
  const checksStep = page.getByRole('region', { name: 'Checks' });
  await expect(checksStep.getByRole('heading', { name: 'Check 1' })).toBeVisible();
  await checksStep.getByRole('button', { name: 'Add check' }).click();
  const secondCheck = checksStep.locator('article.builder-row').filter({
    has: page.getByRole('heading', { name: 'Check 2' }),
  });
  await secondCheck.getByLabel('Name').fill('Review acknowledgement');
  await secondCheck.getByLabel('Name').press('Tab');
  await secondCheck.getByLabel('What to check').selectOption('REVIEW_REQUIRED');
  await secondCheck.getByLabel('Effect').selectOption('ADVISORY');

  await studioNavigation.getByRole('button').filter({ hasText: 'AI & Runtime' }).click();
  await expect(page.getByLabel('Use the default provider and model')).toBeChecked();
  const runtimePreset = page.getByLabel('Approved preset');
  await expect(runtimePreset).toHaveValue('spring-profile-default');
  await expect(runtimePreset.locator('option:checked')).toContainText('Application default');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.locator('[data-save-state="saved"]')).toHaveText('Saved');

  const admin = requestAs(actors.admin);
  await studioNavigation.getByRole('button').filter({ hasText: 'Templates & Content' }).click();
  const uploadForm = page.locator('form.upload-panel');
  const docxUpload = page.waitForResponse((response) =>
    response.request().method() === 'POST' && /\/templates$/.test(new URL(response.url()).pathname));
  await uploadForm.getByLabel('Word or Excel template').setInputFiles(docxTemplatePath);
  await uploadForm.getByLabel('Display name').fill('Facility response document');
  await uploadForm.getByLabel('Purpose').selectOption('OUTPUT');
  await uploadForm.getByRole('button', { name: 'Upload & analyze' }).click();
  expect((await docxUpload).status()).toBe(201);
  await expect(page.getByText('Facility response document', { exact: true })).toBeVisible();

  const xlsxUpload = page.waitForResponse((response) =>
    response.request().method() === 'POST' && /\/templates$/.test(new URL(response.url()).pathname));
  await uploadForm.getByLabel('Word or Excel template').setInputFiles(xlsxTemplatePath);
  await uploadForm.getByLabel('Display name').fill('Facility pricing workbook');
  await uploadForm.getByLabel('Purpose').selectOption('OUTPUT');
  await uploadForm.getByRole('button', { name: 'Upload & analyze' }).click();
  expect((await xlsxUpload).status()).toBe(201);
  await expect(page.getByText('Facility pricing workbook', { exact: true })).toBeVisible();

  await studioNavigation.getByRole('button').filter({ hasText: 'Checks' }).click();
  await page.getByLabel('Word document template').selectOption({ label: 'Facility response document' });
  await page.getByLabel('Pricing workbook template').selectOption({ label: 'Facility pricing workbook' });
  await studioNavigation.getByRole('button').filter({ hasText: 'Calculations & Links' }).click();
  await page.getByRole('button', { name: 'Add link' }).click();
  const firstTemplateLink = page.locator('[aria-label="Template field links"]')
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Template link 1' }) });
  await expect(firstTemplateLink.getByLabel('Template for link 1').locator('option:checked'))
    .toHaveText('Facility response document');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.locator('[data-save-state="saved"]')).toHaveText('Saved');

  await studioNavigation.getByRole('button').filter({ hasText: 'Review' }).click();
  await expect(page.locator('#main-content')).not.toContainText(/\b(?:JSON|UUID)\b/i);
  await expect(page.getByText(
    /All guided checks are complete\. Server validation passed for draft revision \d+ and this draft is ready to publish\./,
  )).toBeVisible();
  await page.getByRole('button', { name: 'Publish stream' }).click();
  await expect(page.getByText('PUBLISHED', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save draft' })).toHaveCount(0);

  const publishedVersions = await expectJson<Array<Record<string, unknown>>>(
    await admin.get('/api/v1/admin/streams?status=PUBLISHED'),
    200,
  );
  const publishedV1 = publishedVersions.find((version) => version.id === v1Id)!;
  expect(publishedV1).toMatchObject({
    name: 'Facility response',
    status: 'PUBLISHED',
    schemaVersion: 2,
    inputs: [expect.objectContaining({ name: 'Facility requirements', required: true })],
    generationRuntime: expect.objectContaining({ presetKey: 'spring-profile-default' }),
  });
  const publishedDefinitionHash = String(publishedV1.definitionHash);
  expect(publishedDefinitionHash).toMatch(/^[a-f0-9]{64}$/);

  const immutableMutation = await admin.put(`/api/v1/admin/stream-versions/${v1Id}`, {
    headers: commandHeaders('mutate-published-version'),
    data: {
      name: 'Illicit published mutation',
      description: 'This payload must never replace the published definition.',
      generationPolicyVersionId: publishedV1.generationPolicyVersionId,
      replayPackageVersionId: publishedV1.replayPackageVersionId,
      inputs: publishedV1.inputs,
      deliverables: publishedV1.deliverables,
      gates: publishedV1.gates,
      expectedDraftRevision: publishedV1.draftRevision,
      schemaVersion: publishedV1.schemaVersion,
      canonicalFields: publishedV1.canonicalFields,
      templateBindings: publishedV1.templateBindings,
      calculations: publishedV1.calculations,
      webView: publishedV1.webView,
      generationRuntime: publishedV1.generationRuntime,
    },
  });
  const immutableProblem = await expectJson<Record<string, unknown>>(immutableMutation, 409);
  expect(immutableProblem.code).toBe('PUBLISHED_VERSION_IMMUTABLE');
  const publishedAfterMutation = await expectJson<Array<Record<string, unknown>>>(
    await admin.get('/api/v1/admin/streams?status=PUBLISHED'),
    200,
  );
  const unchangedV1 = publishedAfterMutation.find((version) => version.id === v1Id);
  expect(unchangedV1).toMatchObject({
    name: 'Facility response',
    status: 'PUBLISHED',
    definitionHash: publishedDefinitionHash,
  });
  await page.reload();
  await expect(page.getByText('PUBLISHED', { exact: true })).toBeVisible();
  await expect(page.getByText('Published definitions are read-only. Duplicate this stream or create a new version to adapt it.')).toBeVisible();

  const pinnedOffer = await expectJson<OfferRecord>(await requestAs(actors.author).post('/api/v1/offers', {
    headers: commandHeaders('pinned-facility-offer'),
    data: { streamVersionId: v1Id, title: 'Pinned facility offer' },
  }), 201);

  await page.locator('#main-content').getByRole('link', { name: 'Streams' }).click();
  let facilityGroup = page.locator('section.stream-group').filter({
    has: page.getByText('facility_response', { exact: true }),
  });
  await facilityGroup.getByRole('button', { name: 'New version' }).click();
  await expect(page.getByRole('heading', { name: 'Stream Studio' })).toBeVisible();
  const v2Id = new URL(page.url()).pathname.split('/').at(-1)!;
  expect(v2Id).not.toBe(v1Id);
  await expect(page.getByLabel('Stream name')).toHaveValue('Facility response');
  await page.getByLabel('Stream name').fill('Facility response v2');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.locator('[data-save-state="saved"]')).toHaveText('Saved');
  await page.getByRole('navigation', { name: 'Stream Studio steps' })
    .getByRole('button').filter({ hasText: 'Review' }).click();
  await page.getByRole('button', { name: 'Publish stream' }).click();
  await expect(page.getByText('PUBLISHED', { exact: true })).toBeVisible();
  await page.locator('#main-content').getByRole('link', { name: 'Streams' }).click();

  facilityGroup = page.locator('section.stream-group').filter({
    has: page.getByText('facility_response', { exact: true }),
  });
  await facilityGroup.getByRole('button', { name: 'Retire Facility response version 1' }).click();
  const retireDialog = page.getByRole('dialog', { name: 'Retire stream version' });
  await retireDialog.getByLabel('Retirement reason').fill('Version 2 supersedes this definition.');
  await retireDialog.getByRole('button', { name: 'Retire version' }).click();
  const retiredV1Row = facilityGroup.getByRole('row').filter({ hasText: 'Version 1' });
  await expect(retiredV1Row.getByText('RETIRED', { exact: true })).toBeVisible();

  const retainedOffer = await expectJson<OfferRecord>(
    await requestAs(actors.author).get(`/api/v1/offers/${pinnedOffer.id}`),
    200,
  );
  expect(retainedOffer.streamVersionId).toBe(v1Id);
  expect(retainedOffer.streamVersionNumber).toBe(1);
  await switchActor(actors.author);
  await page.goto('/offers/new');
  const optionLabels = await page.getByLabel('Published stream version').locator('option').allTextContents();
  expect(optionLabels.some((label) => /Facility response v2.*version 2/.test(label))).toBe(true);
  expect(optionLabels.some((label) => /^Facility response.*version 1/.test(label))).toBe(false);
  await page.goto(`/offers/${pinnedOffer.id}/trace`);
  await expect(page.getByText('Facility response', { exact: true })).toBeVisible();
  await expect(page.getByText(/Version 1|version 1/)).toBeVisible();

  await switchActor(actors.admin);
  await page.goto('/admin/users');
  await expect(page.getByRole('heading', { name: 'Users and roles' })).toBeVisible();
  await expect(page.getByRole('table', { name: 'Platform users' })).toContainText('Riley Reviewer');
  await page.getByLabel('User', { exact: true }).selectOption({ label: 'Riley Reviewer' });
  await page.getByLabel('Role', { exact: true }).selectOption('AUTHOR');
  await page.getByLabel('Scope', { exact: true }).selectOption('GLOBAL');
  await page.getByRole('button', { name: 'Grant role' }).click();
  const grantRow = page.getByRole('table', { name: 'Role assignment history' })
    .getByRole('row')
    .filter({ hasText: 'Riley Reviewer' })
    .filter({ hasText: 'AUTHOR' })
    .first();
  await expect(grantRow).toContainText('ACTIVE');
  await page.getByLabel('Revocation reason').fill('Temporary author access is complete.');
  await grantRow.getByRole('button', { name: 'Revoke AUTHOR from Riley Reviewer' }).click();
  await expect(page.getByRole('table', { name: 'Role assignment history' })).toContainText(
    'Temporary author access is complete.',
  );
});

test('Wrong-role and Admin-only actors cannot mutate governed resources', async ({
  page,
  request,
  requestAs,
  asActor,
  switchActor,
}, testInfo) => {
  test.setTimeout(90_000);
  recordEvidence(testInfo, [
    'PW-FR-059',
    'PW-FR-060',
    'PW-US6-AS6',
    'PW-US6-AS7',
    'PW-RJ-DENIAL-001',
  ]);
  await resetPlatform(request);
  const review = await createOfferReadyForReview(requestAs, 'Role denial response');
  const candidate = await createFeedbackCandidate(requestAs, review);
  const admin = requestAs(actors.admin);
  const author = requestAs(actors.author);
  const beforeStreams = await expectJson<unknown[]>(await admin.get('/api/v1/admin/streams'), 200);

  await asActor(actors.author);
  await page.goto('/admin/streams');
  await expect(page).toHaveURL(/\/error\?code=ACCESS_DENIED/);
  await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
  const deniedCreate = await author.post('/api/v1/admin/streams', {
    headers: commandHeaders('wrong-role-stream'),
    data: { streamKey: 'must_not_exist', name: 'Must not exist' },
  });
  expect(deniedCreate.status()).toBe(403);
  const afterStreams = await expectJson<unknown[]>(await admin.get('/api/v1/admin/streams'), 200);
  expect(afterStreams).toHaveLength(beforeStreams.length);

  const deniedDecision = await admin.post(`/api/v1/revisions/${candidate.candidate.id}/decisions`, {
    headers: commandHeaders('admin-promote'),
    data: {
      outcome: 'PROMOTED',
      reason: 'Admin alone cannot promote.',
      expectedActiveRevisionId: review.revision.id,
    },
  });
  expect(deniedDecision.status()).toBe(403);
  const deniedGate = await admin.post(`/api/v1/revisions/${review.revision.id}/gate-evaluations`, {
    headers: commandHeaders('admin-gate'),
  });
  expect(deniedGate.status()).toBe(403);
  const deniedApproval = await admin.post(`/api/v1/revisions/${review.revision.id}/approval-decisions`, {
    headers: commandHeaders('admin-approval'),
    data: {
      outcome: 'APPROVED',
      reason: 'Admin cannot approve.',
      gateEvaluationAttemptId: '99999999-9999-9999-9999-999999999999',
      expectedActiveRevisionId: review.revision.id,
    },
  });
  expect(deniedApproval.status()).toBe(403);
  const deniedExport = await admin.post(`/api/v1/revisions/${review.revision.id}/export-attempts`, {
    headers: commandHeaders('admin-export'),
    data: {
      approvalDecisionId: '99999999-9999-9999-9999-999999999999',
      expectedActiveRevisionId: review.revision.id,
    },
  });
  expect(deniedExport.status()).toBe(403);

  expect(await expectJson<unknown[]>(
    await requestAs(actors.reviewer).get(`/api/v1/revisions/${review.revision.id}/gate-evaluations`),
    200,
  )).toEqual([]);
  expect(await expectJson<unknown[]>(
    await requestAs(actors.approver).get(`/api/v1/revisions/${review.revision.id}/approval-decisions`),
    200,
  )).toEqual([]);
  expect(await expectJson<unknown[]>(
    await requestAs(actors.approver).get(`/api/v1/revisions/${review.revision.id}/export-attempts`),
    200,
  )).toEqual([]);

  const rejectedAudit = await expectJson<Array<Record<string, unknown>>>(
    await admin.get('/api/v1/audit-events'),
    200,
  );
  expect(rejectedAudit.filter((event) => event.outcome === 'REJECTED').map((event) => event.action)).toEqual(
    expect.arrayContaining(['DECIDE_REVISION', 'CREATE_GATE_EVALUATION', 'CREATE_APPROVAL_DECISION', 'CREATE_EXPORT_ATTEMPT']),
  );
  await switchActor(actors.admin);
  await page.goto('/admin/audit');
  await expect(page.getByRole('heading', { name: 'Audit evidence' })).toBeVisible();
  await expect(page.getByText('REJECTED', { exact: true }).first()).toBeVisible();
});
