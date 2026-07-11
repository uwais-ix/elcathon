import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { APIRequestContext, Page } from '@playwright/test';
import type { components } from '@elcathon/api-client';

import { actors } from '../fixtures/actors';
import { recordEvidence } from '../fixtures/evidence';
import { SEEDED, commandHeaders, expectSha256 } from '../fixtures/public-api';
import { expect, test } from '../fixtures/test';
import {
  createOfferReadyForReview,
  expectJson,
  resetPlatform,
  waitForAttempt,
} from '../fixtures/workflow';

type StreamVersion = components['schemas']['StreamVersion'];
type TemplateVersion = components['schemas']['TemplateVersion'];
type Proposal = components['schemas']['StreamConfigurationProposal'];
type ProposalDecision = components['schemas']['StreamConfigurationDecision'];
type AiRuntimeOption = components['schemas']['AiRuntimeOption'];
type AuditEvent = components['schemas']['AuditEvent'];
type GenerationAttempt = components['schemas']['GenerationAttempt'];
type Offer = components['schemas']['Offer'];
type Revision = components['schemas']['Revision'];
type SourceVersion = components['schemas']['SourceVersion'];
type UpdateStreamRequest = components['schemas']['UpdateStreamVersionRequest'];

const fixtureRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../fixtures/templates');
const docxPath = resolve(fixtureRoot, 'maintenance-offer-template.docx');
const xlsxPath = resolve(fixtureRoot, 'maintenance-pricing-template.xlsx');
const docxBytes = readFileSync(docxPath);
const xlsxBytes = readFileSync(xlsxPath);
const structuredSourceBytes = Buffer.from([
  'Critical incidents require an initial response within 4 hours.',
  'Every maintenance action must be recorded with an owner and completion time.',
  'Delivery milestone: 2026-08-01.',
  'Annual maintenance price: 2500.',
].join('\n'));
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

async function adminStreams(admin: APIRequestContext): Promise<StreamVersion[]> {
  return expectJson<StreamVersion[]>(await admin.get('/api/v1/admin/streams'), 200);
}

async function stream(admin: APIRequestContext, id: string): Promise<StreamVersion> {
  const value = (await adminStreams(admin)).find((candidate) => candidate.id === id);
  expect(value, `stream ${id} must exist`).toBeDefined();
  return value!;
}

async function duplicate(
  admin: APIRequestContext,
  streamKey: string,
  name: string,
): Promise<StreamVersion> {
  return expectJson<StreamVersion>(
    await admin.post(`/api/v1/admin/stream-versions/${SEEDED.streamVersionId}/duplicates`, {
      headers: commandHeaders(`duplicate-${streamKey}`),
      data: { streamKey, name, description: `${name} guided configuration` },
    }),
    201,
  );
}

async function uploadTemplate(
  admin: APIRequestContext,
  version: StreamVersion,
  file: { name: string; mimeType: string; buffer: Buffer },
  templateKey: string,
  name: string,
  purpose: 'INPUT' | 'OUTPUT' | 'REFERENCE' = 'OUTPUT',
): Promise<TemplateVersion> {
  return expectJson<TemplateVersion>(
    await admin.post(`/api/v1/admin/stream-versions/${version.id}/templates`, {
      headers: commandHeaders(`upload-${templateKey}`),
      multipart: {
        templateKey,
        name,
        purpose,
        expectedDraftRevision: String(version.draftRevision ?? 0),
        file,
      },
    }),
    201,
  );
}

function updateBody(version: StreamVersion, overrides: Partial<UpdateStreamRequest> = {}): UpdateStreamRequest {
  return {
    name: version.name,
    description: version.description ?? undefined,
    generationPolicyVersionId: version.generationPolicyVersionId!,
    replayPackageVersionId: version.replayPackageVersionId ?? null,
    expectedDraftRevision: version.draftRevision ?? 0,
    schemaVersion: 2,
    inputs: version.inputs,
    canonicalFields: version.canonicalFields ?? [],
    templateBindings: version.templateBindings ?? [],
    calculations: version.calculations ?? [],
    webView: version.webView,
    gates: version.gates,
    deliverables: version.deliverables,
    generationRuntime: version.generationRuntime,
    ...overrides,
  };
}

async function updateStream(
  admin: APIRequestContext,
  version: StreamVersion,
  overrides: Partial<UpdateStreamRequest> = {},
): Promise<StreamVersion> {
  return expectJson<StreamVersion>(
    await admin.put(`/api/v1/admin/stream-versions/${version.id}`, {
      headers: commandHeaders(`update-${version.streamKey}`),
      data: updateBody(version, overrides),
    }),
    200,
  );
}

async function expectAllStructuredComponents(page: Page): Promise<void> {
  const content = page.locator('app-structured-content').first();
  const components = [
    { title: 'Executive narrative', selector: '.rich-text' },
    { title: 'Service facts', selector: '.key-value-list' },
    { title: 'Service metrics', selector: '.metric-grid' },
    { title: 'Service register', selector: '.structured-table-wrap:not(.pricing-table)' },
    { title: 'Commercial summary', selector: '.pricing-table' },
    { title: 'Delivery timeline', selector: '.document-timeline' },
    { title: 'Source evidence', selector: '.source-references' },
  ] as const;
  await expect(content).toBeVisible();
  for (const component of components) {
    const section = content.getByRole('region', { name: component.title, exact: true });
    await expect(section, `${component.title} section`).toHaveCount(1);
    await expect(section.locator(component.selector)).toBeVisible();
    await expect(section).not.toContainText('Not supplied');
  }
  await expect(page.locator('pre')).toHaveCount(0);
  await expect(page.getByText(/\{"|\[\{"/)).toHaveCount(0);
  const horizontalOverflow = await page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(horizontalOverflow).toBeLessThanOrEqual(0);
}

function expectSanitizedRuntime(value: unknown): void {
  const forbiddenKeys = new Set([
    'apikey',
    'accesstoken',
    'authorization',
    'baseurl',
    'credential',
    'endpoint',
    'password',
    'secret',
    'token',
  ]);
  const pending: unknown[] = [value];
  while (pending.length > 0) {
    const candidate = pending.pop();
    if (Array.isArray(candidate)) {
      pending.push(...candidate);
      continue;
    }
    if (candidate === null || typeof candidate !== 'object') continue;
    for (const [key, nested] of Object.entries(candidate)) {
      expect(forbiddenKeys).not.toContain(key.replaceAll('_', '').toLowerCase());
      pending.push(nested);
    }
  }
}

test('Admin starts, duplicates, navigates, saves, and recovers from a stale guided draft', async ({
  page,
  request,
  requestAs,
  asActor,
  diagnostics,
}, testInfo) => {
  recordEvidence(testInfo, [
    'PW-SS-FR-001',
    'PW-SS-FR-002',
    'PW-SS-FR-003',
    'PW-SS-FR-004',
    'PW-SS-US1-AS1',
    'PW-SS-US1-AS2',
    'PW-SS-US1-AS3',
    'PW-SS-SC-001',
  ]);
  await resetPlatform(request);
  const admin = requestAs(actors.admin);
  const sourceBefore = await stream(admin, SEEDED.streamVersionId);
  await asActor(actors.admin);
  await page.goto('/admin/streams');

  await expect(page.getByRole('heading', { name: 'Manage streams' })).toBeVisible();
  await expect(page.getByText('without editing technical configuration')).toBeVisible();
  await page.getByRole('button', { name: 'Duplicate', exact: true }).click();
  const duplicateDialog = page.locator('dialog[open]');
  await expect(page.getByRole('heading', { name: 'Duplicate stream' })).toBeVisible();
  await duplicateDialog.getByLabel('New stream name').fill('Facilities tender response');
  await duplicateDialog.getByLabel('Description').fill('A reusable facilities tender workflow.');
  const duplicateStartedAt = Date.now();
  await duplicateDialog.getByRole('button', { name: 'Duplicate & configure' }).click();
  await expect(page).toHaveURL(/\/admin\/streams\/facilities_tender_response\/versions\/[^?]+\?step=overview$/);
  await expect(page.getByRole('heading', { name: 'Stream Studio' })).toBeVisible();
  expect(Date.now() - duplicateStartedAt).toBeLessThan(60_000);
  await expect(page.getByText('Reused from a published stream')).toBeVisible();
  await expect(page.getByLabel('Stream name')).toHaveValue('Facilities tender response');
  await expect(page.getByText(/JSON|UUID/, { exact: false })).toHaveCount(0);

  const duplicateId = new URL(page.url()).pathname.split('/').at(-1)!;
  const duplicated = await stream(admin, duplicateId);
  expect(duplicated).toMatchObject({
    copiedFromVersionId: SEEDED.streamVersionId,
    status: 'DRAFT',
    schemaVersion: 2,
    draftRevision: 0,
  });
  expect(await stream(admin, SEEDED.streamVersionId)).toEqual(sourceBefore);

  const studioUrl = page.url();
  const streamName = page.getByLabel('Stream name');
  const streamsLink = page.locator('.page-actions').getByRole('link', { name: 'Streams', exact: true });
  await streamName.fill('Guarded facilities response');
  await expect(page.getByText('Unsaved changes', { exact: true })).toBeVisible();
  await streamsLink.click();
  const leaveDialog = page.getByRole('dialog', { name: 'Discard your changes?' });
  await expect(leaveDialog).toBeVisible();
  const keepEditing = leaveDialog.getByRole('button', { name: 'Keep editing' });
  await expect(keepEditing).toBeFocused();
  await keepEditing.click();
  await expect(page).toHaveURL(studioUrl);
  await expect(streamName).toHaveValue('Guarded facilities response');
  await expect(streamsLink).toBeFocused();

  await streamsLink.click();
  await expect(leaveDialog).toBeVisible();
  await leaveDialog.getByRole('button', { name: 'Discard changes' }).click();
  await expect(page).toHaveURL('/admin/streams');
  await expect(page.getByRole('heading', { name: 'Manage streams' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Duplicate', exact: true }).first()).toBeVisible();
  await page.goto(studioUrl);
  await expect(page.getByRole('heading', { name: 'Stream Studio' })).toBeVisible();
  await expect(streamName).toHaveValue('Facilities tender response');

  const studioNavigation = page.getByRole('navigation', { name: 'Stream Studio steps' });
  for (const step of [
    { button: 'Overview', key: 'overview', heading: 'Overview' },
    { button: 'Files Needed', key: 'files', heading: 'Files Needed' },
    { button: 'Templates & Content', key: 'templates', heading: 'Templates & Content' },
    { button: 'Calculations & Links', key: 'calculations', heading: 'Calculations & Links' },
    { button: 'Checks', key: 'checks', heading: 'Checks' },
    { button: 'AI & Runtime', key: 'ai', heading: 'AI & Runtime' },
    { button: 'Review', key: 'review', heading: 'Review' },
  ]) {
    await studioNavigation.getByRole('button', { name: step.button }).click();
    await expect(page).toHaveURL(new RegExp(`\\?step=${step.key}$`));
    await expect(page.getByRole('heading', { name: step.heading, exact: true })).toBeVisible();
  }

  await page.getByRole('button', { name: 'Files Needed' }).click();
  await expect(page).toHaveURL(/\?step=files$/);
  await expect(page.getByRole('heading', { name: 'Files Needed' })).toBeVisible();
  await page.getByRole('button', { name: 'Duplicate file requirement 1' }).click();
  await expect(page.getByRole('heading', { name: 'File requirement 2' })).toBeVisible();
  await page.getByRole('button', { name: 'Remove file requirement 2' }).click();
  await expect(page.getByText('Unsaved changes', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'File requirement 2' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Duplicate file requirement 1' }).click();
  await page.getByLabel('Name').nth(1).fill('Pricing workbook');
  await page.getByLabel('Accepted file type').nth(1).selectOption('SPREADSHEETS');
  let releaseSave!: () => void;
  const saveResponseHeld = new Promise<void>((resolve) => { releaseSave = resolve; });
  const saveEndpoint = new RegExp(`/api/v1/admin/stream-versions/${duplicateId}$`);
  await page.route(saveEndpoint, async (route) => {
    if (route.request().method() !== 'PUT') return route.continue();
    const response = await route.fetch();
    await saveResponseHeld;
    await route.fulfill({ response });
  });
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.locator('.studio-layout')).toHaveAttribute('inert', '');
  releaseSave();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await expect(page.locator('.studio-layout')).not.toHaveAttribute('inert', '');
  await page.unroute(saveEndpoint);

  const saved = await stream(admin, duplicateId);
  expect(saved.inputs).toHaveLength(2);
  expect(saved.inputs[1]).toMatchObject({ name: 'Pricing workbook', required: true });
  const external = await updateStream(admin, saved, { name: 'Externally preserved name' });
  expect(external.draftRevision).toBe((saved.draftRevision ?? 0) + 1);
  diagnostics.allowHttpFailure(/\/api\/v1\/admin\/stream-versions\/[^/]+$/, 409);
  await studioNavigation.getByRole('button', { name: 'Overview' }).click();
  await page.getByLabel('Stream name').fill('Stale browser edit');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText('Updated elsewhere')).toBeVisible();
  await expect(page.getByRole('alert')).toContainText(/reload/i);
  expect((await stream(admin, duplicateId)).name).toBe('Externally preserved name');

  await page.getByRole('alert').getByRole('button', { name: 'Retry' }).click();
  const reloadDialog = page.getByRole('dialog', { name: 'Reload saved values?' });
  await expect(reloadDialog).toBeVisible();
  await reloadDialog.getByRole('button', { name: 'Keep editing' }).click();
  await expect(streamName).toHaveValue('Stale browser edit');
  expect((await stream(admin, duplicateId)).name).toBe('Externally preserved name');
  await page.getByRole('alert').getByRole('button', { name: 'Retry' }).click();
  await reloadDialog.getByRole('button', { name: 'Reload saved version' }).click();
  await expect(streamName).toHaveValue('Externally preserved name');
  await expect(page.getByText('No unsaved changes', { exact: true })).toBeVisible();

  await studioNavigation.getByRole('button', { name: 'AI & Runtime' }).click();
  const transientBrief = 'Keep this unsubmitted configuration brief while I inspect another screen.';
  await page.getByLabel('What should this stream accomplish?').fill(transientBrief);
  await expect(page.getByText('No unsaved changes', { exact: true })).toBeVisible();
  await expect(page.getByText('Unsubmitted step input', { exact: true })).toBeVisible();
  await streamsLink.click();
  await expect(leaveDialog).toBeVisible();
  await leaveDialog.getByRole('button', { name: 'Keep editing' }).click();
  await expect(page.getByLabel('What should this stream accomplish?')).toHaveValue(transientBrief);
  await streamsLink.click();
  await leaveDialog.getByRole('button', { name: 'Discard changes' }).click();
  await expect(page).toHaveURL('/admin/streams');
  await expect(page.getByRole('button', { name: 'Duplicate', exact: true }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Start blank' }).first().click();
  const startDialog = page.locator('dialog[open]');
  await startDialog.getByLabel('Stream name').fill('Blank web offer');
  await startDialog.getByLabel('Description').fill('Started without a technical identifier.');
  await startDialog.getByRole('button', { name: 'Open guided studio' }).click();
  await expect(page).toHaveURL(/\/admin\/streams\/blank_web_offer\/versions\/[^?]+\?step=overview$/);
  await expect(page.getByRole('heading', { name: 'Stream Studio' })).toBeVisible();
  const blankId = new URL(page.url()).pathname.split('/').at(-1)!;
  expect(await stream(admin, blankId)).toMatchObject({
    streamKey: 'blank_web_offer',
    copiedFromVersionId: null,
    schemaVersion: 2,
    draftRevision: 0,
  });
});

test('Admin uploads Office templates, inspects formulas, builds safe calculations, and links shared fields', async ({
  page,
  request,
  requestAs,
  asActor,
  diagnostics,
}, testInfo) => {
  recordEvidence(testInfo, [
    'PW-SS-FR-006',
    'PW-SS-FR-005',
    'PW-SS-FR-007',
    'PW-SS-FR-008',
    'PW-SS-FR-009',
    'PW-SS-FR-010',
    'PW-SS-US2-AS1',
    'PW-SS-US2-AS2',
    'PW-SS-US2-AS3',
    'PW-SS-US2-AS4',
    'PW-SS-US2-AS5',
    'PW-SS-US1-AS4',
    'PW-SS-SC-003',
  ]);
  await resetPlatform(request);
  const admin = requestAs(actors.admin);
  const draft = await duplicate(admin, 'template_link_studio', 'Template link studio');
  await asActor(actors.admin);
  await page.goto(`/admin/streams/${draft.streamKey}/versions/${draft.id}?step=templates`);
  await expect(page.getByRole('heading', { name: 'Templates & Content' })).toBeVisible();

  const docxResponse = page.waitForResponse((response) =>
    response.request().method() === 'POST' && /\/templates$/.test(new URL(response.url()).pathname));
  const uploadForm = page.locator('form.upload-panel');
  await uploadForm.getByLabel('Word or Excel template').setInputFiles(docxPath);
  await uploadForm.getByLabel('Display name').fill('Maintenance offer document');
  await uploadForm.getByLabel('Purpose').selectOption('OUTPUT');
  await expect(page.getByText('No unsaved changes', { exact: true })).toBeVisible();
  await uploadForm.getByRole('button', { name: 'Upload & analyze' }).click();
  expect((await docxResponse).status()).toBe(201);
  await expect(page.getByText('Maintenance offer document', { exact: true })).toBeVisible();

  const xlsxResponse = page.waitForResponse((response) =>
    response.request().method() === 'POST' && /\/templates$/.test(new URL(response.url()).pathname));
  await uploadForm.getByLabel('Word or Excel template').setInputFiles(xlsxPath);
  await uploadForm.getByLabel('Display name').fill('Maintenance pricing workbook');
  await uploadForm.getByRole('button', { name: 'Upload & analyze' }).click();
  expect((await xlsxResponse).status()).toBe(201);

  const afterUploads = await stream(admin, draft.id);
  expect(afterUploads.templates).toHaveLength(2);
  const docx = afterUploads.templates!.find((template) => template.mediaType === DOCX)!;
  const xlsx = afterUploads.templates!.find((template) => template.mediaType === XLSX)!;
  expectSha256(docx.sha256);
  expectSha256(xlsx.sha256);
  expect(docx.regions.map((region) => region.kind)).toEqual(expect.arrayContaining(['HEADING', 'PLACEHOLDER', 'TABLE']));
  expect(xlsx.regions.map((region) => region.kind)).toEqual(expect.arrayContaining(['SHEET', 'CELL', 'FORMULA']));
  const docxTemplateDetails = page.locator('.template-list > details').filter({
    hasText: 'Maintenance offer document',
  });
  await docxTemplateDetails.locator('summary').click();
  await expect(docxTemplateDetails.locator('strong').filter({ hasText: /^Maintenance offer$/ })).toBeVisible();
  await expect(page.getByText(`SHA-256 ${docx.sha256}`, { exact: true })).toBeVisible();
  await page.getByText('Maintenance pricing workbook', { exact: true }).first().click();
  await expect(page.getByText(/B2\*C2|ROUND\(SUM\(D2:D2\),2\)/).first()).toBeVisible();
  await expect(page.getByText(`SHA-256 ${xlsx.sha256}`, { exact: true })).toBeVisible();

  diagnostics.allowHttpFailure(/\/api\/v1\/admin\/stream-versions\/[^/]+\/templates$/, 422);
  await uploadForm.getByLabel('Word or Excel template').setInputFiles({
    name: 'unsafe-macro.xlsm',
    mimeType: DOCX,
    buffer: docxBytes,
  });
  await uploadForm.getByLabel('Display name').fill('Unsafe macro template');
  await uploadForm.getByRole('button', { name: 'Upload & analyze' }).click();
  await expect(page.getByRole('alert')).toContainText(/macro/i);
  expect((await stream(admin, draft.id)).templates).toHaveLength(2);
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.getByRole('alert').getByRole('button', { name: 'Retry' }).click();
  const recoveredUpload = page.waitForResponse((response) =>
    response.request().method() === 'POST' && /\/templates$/.test(new URL(response.url()).pathname));
  await uploadForm.getByLabel('Word or Excel template').setInputFiles(docxPath);
  await uploadForm.getByLabel('Display name').fill('Recovered reference document');
  await uploadForm.getByLabel('Purpose').selectOption('REFERENCE');
  await uploadForm.getByRole('button', { name: 'Upload & analyze' }).click();
  expect((await recoveredUpload).status()).toBe(201);
  await expect(page.getByText('Recovered reference document', { exact: true })).toBeVisible();
  expect((await stream(admin, draft.id)).templates).toHaveLength(3);

  await page.getByRole('button', { name: 'Add field' }).click();
  const secondField = page.locator('article.builder-row').filter({
    has: page.getByRole('heading', { name: 'Content field 2', exact: true }),
  });
  await secondField.getByLabel('Label').fill('Response hours');
  await secondField.getByLabel('Label').press('Tab');
  await secondField.getByLabel('Data type').selectOption('NUMBER');
  await secondField.getByLabel('Value source').selectOption('OPTIONAL');
  await page.getByRole('button', { name: 'Add field' }).click();
  const thirdField = page.locator('article.builder-row').filter({
    has: page.getByRole('heading', { name: 'Content field 3', exact: true }),
  });
  await thirdField.getByLabel('Label').fill('Double response hours');
  await thirdField.getByLabel('Label').press('Tab');
  await thirdField.getByLabel('Data type').selectOption('NUMBER');
  await thirdField.getByLabel('Value source').selectOption('CALCULATED');
  await page.getByRole('button', { name: 'Calculations & Links' }).click();
  await expect(page).toHaveURL(/\?step=calculations$/);
  await expect(page.getByRole('heading', { name: 'Extracted formula suggestions' })).toBeVisible();
  await expect(page.getByText(/B2\*C2|ROUND\(SUM\(D2:D2\),2\)/).first()).toBeVisible();

  await page.getByRole('button', { name: 'Add link' }).click();
  await page.getByRole('button', { name: 'Add link' }).click();
  const docxRegion = docx.regions.find((region) => region.kind === 'PLACEHOLDER' && region.dataType === 'TEXT')
    ?? docx.regions.find((region) => region.kind === 'PLACEHOLDER')!;
  const numericRegion = xlsx.regions.find((region) => ['NUMBER', 'CURRENCY', 'PERCENT'].includes(region.dataType))
    ?? xlsx.regions.find((region) => region.kind === 'FORMULA')!;
  const textRegion = xlsx.regions.find((region) => region.kind === 'CELL' && region.dataType === 'TEXT')!;
  await page.getByLabel('Template for link 1').selectOption(docx.id);
  await page.getByLabel('Region for link 1').selectOption(docxRegion.regionKey);
  await page.getByLabel('Canonical field for link 1').selectOption('executive_summary');
  await page.getByLabel('Template for link 2').selectOption(xlsx.id);
  await page.getByLabel('Region for link 2').selectOption(numericRegion.regionKey);
  await expect(page.getByText(/cannot bind|type mismatch|does not match/i)).toBeVisible();
  await page.getByLabel('Region for link 2').selectOption(textRegion.regionKey);
  await page.getByLabel('Canonical field for link 2').selectOption('executive_summary');
  await expect(page.getByText(/cannot bind|type mismatch|does not match/i)).toHaveCount(0);

  await page.getByRole('button', { name: 'Add calculation' }).click();
  const calculation = page.locator('article.builder-row').filter({
    has: page.getByRole('heading', { name: 'Calculation 1', exact: true }),
  });
  await calculation.getByLabel('Name').fill('Response window total');
  await calculation.getByLabel('Name').press('Tab');
  await calculation.getByLabel('Output field').selectOption('response_hours');
  await calculation.getByLabel('Operation').selectOption('ADD');
  await calculation.getByLabel('First value').selectOption('response_hours');
  await calculation.getByLabel('Second value').selectOption('response_hours');
  expect(await calculation.getByLabel('Operation').locator('option').allTextContents()).not.toContain('JavaScript');
  const directCycleAlert = page.getByText(
    'Response window total cannot use its own output as an input.',
    { exact: true },
  );
  await expect(directCycleAlert).toBeVisible();
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();

  const cyclicDraft = await stream(admin, draft.id);
  expect(cyclicDraft.calculations?.[0].outputFieldKey).toBe('response_hours');
  await page.getByRole('button', { name: 'Review' }).click();
  await expect(page).toHaveURL(/\?step=review$/);
  const cycleIssue = page.getByRole('button', {
    name: /Calculations & Links: Calculated fields must form an acyclic dependency graph\./,
  });
  await expect(cycleIssue).toBeVisible();
  await expect(page.getByRole('button', { name: 'Publish stream' })).toBeDisabled();
  expect(await stream(admin, draft.id)).toEqual(cyclicDraft);

  await cycleIssue.click();
  await expect(page).toHaveURL(/\?step=calculations$/);
  await calculation.getByLabel('Output field').selectOption('double_response_hours');
  await expect(directCycleAlert).toHaveCount(0);
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  const saved = await stream(admin, draft.id);
  expect(saved.templateBindings).toHaveLength(2);
  expect(new Set(saved.templateBindings!.map((binding) => binding.canonicalFieldKey))).toEqual(new Set(['executive_summary']));
  expect(saved.calculations?.[0].outputFieldKey).toBe('double_response_hours');
  expect(saved.calculations?.[0].expression.operator).toBe('ADD');

  const advancedExpression: components['schemas']['CalculationExpression'] = {
    operator: 'ROUND',
    operands: [{
      operator: 'ADD',
      operands: [
        { operator: 'INPUT', fieldKey: 'response_hours', operands: [] },
        { operator: 'CONSTANT', numberValue: 2, operands: [] },
      ],
    }],
  };
  const exactCustomBytes = 1_500_001;
  const preservedGateConfig = { minimumSupportRatio: 0.95, evidenceMode: 'strict' };
  const advanced = await updateStream(admin, saved, {
    inputs: saved.inputs.map((input, index) => index === 0 ? {
      ...input,
      acceptedMediaTypes: ['application/x-customer-package', 'text/plain'],
      maxSizeBytes: exactCustomBytes,
    } : input),
    calculations: [{
      ...saved.calculations![0],
      expression: advancedExpression,
      roundingScale: 8,
      missingInputBehavior: 'ZERO',
    }],
    webView: { ...saved.webView!, key: 'preserved_offer_view', name: 'Preserved offer view' },
    gates: saved.gates.map((gate, index) => index === 0 ? { ...gate, ruleConfig: preservedGateConfig } : gate),
  });
  await page.reload();
  await expect(page.getByRole('region', { name: 'Advanced calculation expression' })).toContainText(
    'Round(Add(Response hours, 2))',
  );
  await expect(calculation.getByText('Sample result: 6.', { exact: true })).toBeVisible();
  await expect(calculation.getByLabel('When an input is missing')).toHaveValue('ZERO');
  await expect(calculation.getByLabel('Decimal places')).toHaveValue('8');
  await expect(calculation.getByLabel('Decimal places')).toHaveAttribute('max', '12');

  await page.getByRole('button', { name: 'Files Needed' }).click();
  await expect(page.getByLabel('Accepted file type').first()).toHaveValue('CUSTOM');
  await expect(page.getByText('The existing custom file types stay unchanged until you choose a preset.')).toBeVisible();
  await expect(page.getByText('The exact existing byte limit stays unchanged until you edit this value.')).toBeVisible();
  await page.getByRole('button', { name: 'Overview' }).click();
  await page.getByLabel('Description').fill('An unrelated guided description edit.');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();

  const lossless = await stream(admin, draft.id);
  expect(lossless.draftRevision).toBe((advanced.draftRevision ?? 0) + 1);
  expect(lossless.inputs[0]).toMatchObject({
    acceptedMediaTypes: ['application/x-customer-package', 'text/plain'],
    maxSizeBytes: exactCustomBytes,
  });
  expect(lossless.calculations?.[0]).toMatchObject({
    expression: advancedExpression,
    roundingScale: 8,
    missingInputBehavior: 'ZERO',
  });
  expect(lossless.webView).toMatchObject({ key: 'preserved_offer_view', name: 'Preserved offer view' });
  expect(lossless.gates[0].ruleConfig).toEqual(preservedGateConfig);

  await page.getByRole('button', { name: 'Calculations & Links' }).click();
  await calculation.getByRole('button', { name: 'Convert to guided fields' }).click();
  await expect(calculation.getByRole('region', { name: 'Advanced calculation expression' })).toHaveCount(0);
  await expect(calculation.getByLabel('Operation')).toHaveValue('ADD');
  await calculation.getByLabel('Second value').selectOption('response_hours');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  const converted = await stream(admin, draft.id);
  expect(converted.calculations?.[0].expression).toEqual({
    operator: 'ADD',
    operands: [
      { operator: 'INPUT', fieldKey: 'response_hours', operands: [] },
      { operator: 'INPUT', fieldKey: 'response_hours', operands: [] },
    ],
  });
  expect(converted.inputs[0].maxSizeBytes).toBe(exactCustomBytes);
  expect(converted.webView).toMatchObject({ key: 'preserved_offer_view', name: 'Preserved offer view' });
  expect(converted.gates[0].ruleConfig).toEqual(preservedGateConfig);
});

test('Admin generates explicit traced AI configuration proposals with a sanitized runtime', async ({
  page,
  request,
  requestAs,
  asActor,
}, testInfo) => {
  recordEvidence(testInfo, [
    'PW-SS-FR-011',
    'PW-SS-FR-012',
    'PW-SS-FR-013',
    'PW-SS-FR-014',
    'PW-SS-FR-015',
    'PW-SS-FR-016',
    'PW-SS-FR-017',
    'PW-SS-FR-026',
    'PW-SS-US3-AS1',
    'PW-SS-US3-AS2',
    'PW-SS-US3-AS3',
    'PW-SS-US3-AS4',
    'PW-SS-US3-AS5',
    'PW-SS-US3-AS6',
    'PW-SS-US5-AS4',
  ]);
  await resetPlatform(request);
  const admin = requestAs(actors.admin);
  let draft = await duplicate(admin, 'ai_configuration_studio', 'AI configuration studio');
  const template = await uploadTemplate(admin, draft, {
    name: 'maintenance-offer-template.docx', mimeType: DOCX, buffer: docxBytes,
  }, 'ai_offer_template', 'AI offer template');
  draft = await stream(admin, draft.id);
  const [runtimeOption] = await expectJson<AiRuntimeOption[]>(
    await admin.get('/api/v1/admin/ai-runtime-options'),
    200,
  );
  expectSanitizedRuntime(runtimeOption);
  await asActor(actors.admin);
  await page.goto(`/admin/streams/${draft.streamKey}/versions/${draft.id}?step=ai`);
  await expect(page.getByRole('heading', { name: 'AI & Runtime' })).toBeVisible();
  await expect(page.getByLabel('Use the default provider and model')).toBeChecked();
  await expect(page.getByLabel('Approved preset')).toHaveValue('spring-profile-default');
  await expect(page.locator('.runtime-identity strong')).toHaveText(runtimeOption.model);
  expect((await page.locator('label').allTextContents()).join(' ')).not.toMatch(/endpoint|token|credential|secret/i);
  await expect(page.getByLabel('Maximum response length')).toHaveAttribute('max', '8192');
  const generationMode = page.getByRole('group', { name: 'Generation mode' });

  const before = await stream(admin, draft.id);
  const replayBrief = 'Build a maintenance response with linked source fields, pricing, checks, and web content.';
  await page.getByLabel('What should this stream accomplish?').fill(replayBrief);
  await page.getByRole('group', { name: 'Templates to consider' })
    .getByRole('checkbox', { name: 'AI offer template' }).check();
  await generationMode.getByRole('radio', { name: 'Replay', exact: true }).check();
  await expect(page.getByText('No unsaved changes', { exact: true })).toBeVisible();
  const acceptedResponse = page.waitForResponse((response) =>
    response.request().method() === 'POST'
      && /\/api\/v1\/admin\/stream-versions\/[^/]+\/configuration-proposals$/.test(new URL(response.url()).pathname));
  await page.getByRole('button', { name: 'Generate configuration proposal' }).click();
  const accepted = await (await acceptedResponse).json() as Proposal;
  expect(accepted).toMatchObject({
    mode: 'REPLAY',
    status: 'PENDING',
    baseDraftRevision: before.draftRevision,
    selectedTemplateVersionIds: [template.id],
  });
  expectSha256(accepted.inputHash);
  const replayProposal = page.locator('article.proposal').filter({ hasText: replayBrief });
  await expect(replayProposal.getByText('Ready for review', { exact: true })).toBeVisible();
  await expect(replayProposal).toContainText('REPLAY proposal');
  await expect(replayProposal).toContainText('Content');
  const firstProposedChange = replayProposal.locator('.proposal-changes details').first();
  await firstProposedChange.locator('summary').click();
  await expect(firstProposedChange.getByText('Before', { exact: true })).toBeVisible();
  await expect(firstProposedChange.getByText('After', { exact: true })).toBeVisible();
  await expect(firstProposedChange.locator('app-structured-content')).toHaveCount(2);
  await page.setViewportSize({ width: 390, height: 844 });
  const proposalTable = firstProposedChange.locator('.structured-table-wrap').first();
  await expect(proposalTable).toBeVisible();
  expect(await page.evaluate(() =>
    document.documentElement.scrollWidth <= document.documentElement.clientWidth,
  )).toBe(true);
  expect(await proposalTable.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
  await page.setViewportSize({ width: 1280, height: 720 });
  const afterProposal = await stream(admin, draft.id);
  expect(afterProposal.draftRevision).toBe(before.draftRevision);
  expect(afterProposal.definitionHash).toBeNull();

  const groupCheckboxes = replayProposal.locator('.proposal-group > input[type="checkbox"]');
  for (const checkbox of await groupCheckboxes.all()) await checkbox.uncheck();
  await replayProposal.getByRole('checkbox', { name: /^Content \d+ configuration section/ }).check();
  await expect(replayProposal.getByRole('button', { name: 'Apply selected changes' })).toBeEnabled();
  const decisionResponse = page.waitForResponse((response) =>
    response.request().method() === 'POST'
      && /\/api\/v1\/admin\/stream-configuration-proposals\/[^/]+\/decisions$/.test(new URL(response.url()).pathname));
  await replayProposal.getByRole('button', { name: 'Apply selected changes' }).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  const decision = await (await decisionResponse).json() as ProposalDecision;
  const afterApply = await stream(admin, draft.id);
  expect(afterApply.draftRevision).toBe((before.draftRevision ?? 0) + 1);
  expect(afterApply.canonicalFields?.length).toBeGreaterThan(0);
  expect(decision).toMatchObject({ outcome: 'APPLIED', selectedGroups: ['CONTENT'] });
  expectSha256(decision.beforeHash);
  expectSha256(decision.afterHash);
  await expect(replayProposal.getByText('APPLIED', { exact: true })).toBeVisible();
  await expect(replayProposal.getByRole('button', { name: 'Apply selected changes' })).toHaveCount(0);

  const dismissBrief = 'Dismiss this otherwise valid replay proposal without changing the current draft.';
  await page.getByLabel('What should this stream accomplish?').fill(dismissBrief);
  await generationMode.getByRole('radio', { name: 'Replay', exact: true }).check();
  await page.getByRole('button', { name: 'Generate configuration proposal' }).click();
  const dismissProposal = page.locator('article.proposal').filter({ hasText: dismissBrief });
  await expect(dismissProposal.getByText('Ready for review', { exact: true })).toBeVisible();
  const revisionBeforeDismiss = (await stream(admin, draft.id)).draftRevision;
  const dismissReason = 'The proposal repeats content already applied from the first review.';
  const dismissResponse = page.waitForResponse((response) =>
    response.request().method() === 'POST'
      && /\/api\/v1\/admin\/stream-configuration-proposals\/[^/]+\/decisions$/.test(new URL(response.url()).pathname));
  await dismissProposal.getByRole('button', { name: 'Dismiss' }).click();
  await dismissProposal.getByLabel('Why are you dismissing this proposal?').fill(dismissReason);
  await dismissProposal.getByRole('button', { name: 'Confirm dismissal' }).click();
  const dismissed = await (await dismissResponse).json() as ProposalDecision;
  expect(dismissed).toMatchObject({ outcome: 'DISMISSED', selectedGroups: [], reason: dismissReason });
  expect(dismissed.beforeHash).toBe(dismissed.afterHash);
  expect((await stream(admin, draft.id)).draftRevision).toBe(revisionBeforeDismiss);
  await page.reload();
  const persistedAppliedProposal = page.locator('article.proposal').filter({ hasText: replayBrief });
  const persistedDismissedProposal = page.locator('article.proposal').filter({ hasText: dismissBrief });
  await expect(persistedAppliedProposal.getByText('APPLIED', { exact: true })).toBeVisible();
  await expect(persistedDismissedProposal.getByText('DISMISSED', { exact: true })).toBeVisible();
  await expect(persistedDismissedProposal.getByRole('button', { name: 'Dismiss' })).toHaveCount(0);

  expect((await request.post('/api/test-support/live-output-faults', { data: { times: 1 } })).status()).toBe(204);
  const failedBrief = 'Return invalid live configuration output and preserve the current stream draft.';
  await page.getByLabel('What should this stream accomplish?').fill(failedBrief);
  await generationMode.getByRole('radio', { name: 'Live', exact: true }).check();
  await page.getByRole('button', { name: 'Generate configuration proposal' }).click();
  const failedProposal = page.locator('article.proposal').filter({ hasText: failedBrief });
  await expect(failedProposal.getByText('FAILED', { exact: true })).toBeVisible();
  await expect(failedProposal).toContainText(/could not produce a valid configuration/i);
  expect((await stream(admin, draft.id)).draftRevision).toBe(afterApply.draftRevision);

  const staleBrief = 'Create a proposal that will become stale after another administrator saves.';
  await page.getByLabel('What should this stream accomplish?').fill(staleBrief);
  await generationMode.getByRole('radio', { name: 'Replay', exact: true }).check();
  await page.getByRole('button', { name: 'Generate configuration proposal' }).click();
  await expect(page.locator('article.proposal').filter({ hasText: staleBrief })
    .getByText('Ready for review', { exact: true })).toBeVisible();
  const beforeExternal = await stream(admin, draft.id);
  await updateStream(admin, beforeExternal, { description: 'A newer administrator edit.' });
  await page.reload();
  const staleProposal = page.locator('article.proposal').filter({ hasText: staleBrief });
  await expect(staleProposal.getByText('STALE', { exact: true })).toBeVisible();
  await expect(staleProposal.getByRole('button', { name: 'Apply selected changes' })).toHaveCount(0);
  expect((await stream(admin, draft.id)).description).toBe('A newer administrator edit.');
  const auditEvents = await expectJson<AuditEvent[]>(await admin.get('/api/v1/audit-events'), 200);
  const configurationActions = new Set(auditEvents.map((event) => event.action));
  const requiredActions = [
    'DUPLICATE_STREAM_VERSION',
    'UPLOAD_STREAM_TEMPLATE',
    'CREATE_STREAM_CONFIGURATION_PROPOSAL',
    'COMPLETE_STREAM_CONFIGURATION_PROPOSAL',
    'DECIDE_STREAM_CONFIGURATION_PROPOSAL',
    'UPDATE_STREAM_VERSION_DRAFT',
  ];
  for (const action of requiredActions) {
    expect(configurationActions.has(action), `missing audit action ${action}`).toBe(true);
  }
  for (const event of auditEvents.filter((item) => requiredActions.includes(item.action))) {
    expect(event.correlationId).toMatch(/^[0-9a-f-]{36}$/);
    expectSha256(event.eventHash);
    expect(event.actorId ?? event.initiatingActorId).toBeTruthy();
  }
});

test('Offer dashboard and structured web views keep schema-one offers readable and role-aware', async ({
  page,
  request,
  requestAs,
  asActor,
  switchActor,
}, testInfo) => {
  recordEvidence(testInfo, [
    'PW-SS-FR-020',
    'PW-SS-FR-021',
    'PW-SS-FR-022',
    'PW-SS-FR-023',
    'PW-SS-FR-024',
    'PW-SS-US4-AS1',
    'PW-SS-US4-AS3',
    'PW-SS-US4-AS4',
    'PW-RT-16-S',
  ]);
  await resetPlatform(request);
  const review = await createOfferReadyForReview(requestAs, 'Dashboard maintenance offer');
  await asActor(actors.author);
  await page.goto('/offers');
  await page.getByRole('link', { name: `Open offer ${review.offer.reference}` }).click();
  await expect(page).toHaveURL(`/offers/${review.offer.id}/overview`);
  await expect(page.getByRole('heading', { name: 'Offer overview' })).toBeVisible();
  await expect(page.getByText(review.offer.reference, { exact: false })).toBeVisible();
  const progressStages = page.getByRole('list', { name: 'Offer lifecycle progress' }).getByRole('listitem');
  await expect(progressStages).toHaveCount(6);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => {
    const bounds = await progressStages.last().boundingBox();
    return bounds !== null && bounds.x >= 0 && bounds.x + bounds.width <= 390;
  }).toBe(true);
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(page.getByLabel('Offer status summary')).toContainText('1 of 1 ready');
  await expect(page.getByLabel('Offer status summary')).toContainText('Revisions');
  await expect(page.getByLabel('Offer status summary')).toContainText('Feedback');
  await expect(page.getByLabel('Offer status summary')).toContainText('Checks');
  await expect(page.getByLabel('Offer status summary')).toContainText('Approval');
  await expect(page.getByLabel('Offer status summary')).toContainText('Package');
  await expect(page.getByRole('heading', { name: 'Recent activity' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Available views' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Offer views' }).getByRole('link', { name: 'Sources' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Offer views' }).getByRole('link', { name: 'Exports' })).toHaveCount(0);

  await page.getByRole('navigation', { name: 'Offer views' }).getByRole('link', { name: 'Offer' }).click();
  await expect(page).toHaveURL(`/offers/${review.offer.id}/workspace`);
  await expect(page.getByRole('heading', { name: 'Offer workspace' })).toBeVisible();
  await expect(page.locator('app-structured-content').first()).toContainText(/maintenance|response/i);
  await expect(page.locator('pre')).toHaveCount(0);
  await expect(page.getByText(/\{"|\[\{"/)).toHaveCount(0);
  await page.goto(`/offers/${review.offer.id}/revisions/${review.revision.id}`);
  await expect(page.getByRole('heading', { name: 'Offer revision' })).toBeVisible();
  await expect(page.locator('app-structured-content').first()).toBeVisible();
  await expect(page.locator('pre')).toHaveCount(0);

  await switchActor(actors.reviewer);
  await page.goto(`/offers/${review.offer.id}/overview`);
  const reviewerNavigation = page.getByRole('navigation', { name: 'Offer views' });
  await expect(page.getByRole('link', { name: 'Review offer' })).toBeVisible();
  await expect(reviewerNavigation.getByRole('link', { name: 'Review & checks' })).toBeVisible();
  await expect(reviewerNavigation.getByRole('link', { name: 'Sources' })).toHaveCount(0);
  await expect(reviewerNavigation.getByRole('link', { name: 'Exports' })).toHaveCount(0);
  const seeded = await expectJson<StreamVersion>(
    await requestAs(actors.author).get(`/api/v1/streams/light_maintenance_response/versions/1`),
    200,
  );
  expect(seeded.schemaVersion ?? 1).toBe(1);
  expect(review.attempt.status).toBe('SUCCEEDED');
});

test('Review publishes a pinned schema-two stream and exposes correlated configuration audit evidence', async ({
  page,
  request,
  requestAs,
  asActor,
}, testInfo) => {
  recordEvidence(testInfo, [
    'PW-SS-FR-018',
    'PW-SS-FR-019',
    'PW-SS-FR-025',
    'PW-SS-US5-AS1',
    'PW-SS-US5-AS2',
    'PW-SS-US5-AS3',
    'PW-SS-US4-AS2',
    'PW-SS-SC-005',
    'PW-SS-SC-006',
  ]);
  await resetPlatform(request);
  const admin = requestAs(actors.admin);
  const [runtimeOption] = await expectJson<AiRuntimeOption[]>(
    await admin.get('/api/v1/admin/ai-runtime-options'),
    200,
  );
  let draft = await duplicate(admin, 'published_studio_offer', 'Published studio offer');
  await asActor(actors.admin);
  await page.goto(`/admin/streams/${draft.streamKey}/versions/${draft.id}?step=review`);
  await expect(page.getByRole('heading', { name: /issues need attention/ })).toBeVisible();
  await expect(page.getByRole('button', {
    name: 'Checks: Select an output template for the Word document.',
  })).toBeVisible();
  await expect(page.getByRole('button', {
    name: 'Checks: Select an output template for the pricing workbook.',
  })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Publish stream' })).toBeDisabled();
  const wordTemplateIssue = page.locator('button[data-issue-field="deliverables.DOCX.templateVersionId"]');
  await wordTemplateIssue.click();
  await expect(page).toHaveURL(/\?step=checks$/);
  await expect(page.getByLabel('Word document template')).toBeFocused();
  const invalidPublication = await admin.post(`/api/v1/admin/stream-versions/${draft.id}/publish`, {
    headers: commandHeaders('invalid-studio-publication'),
  });
  const invalidProblem = await expectJson<{ code: string; violations: Array<{ field: string }> }>(
    invalidPublication,
    422,
  );
  expect(invalidProblem.code).toBe('STREAM_DEFINITION_INVALID');
  expect(invalidProblem.violations.length).toBeGreaterThan(0);
  expect((await stream(admin, draft.id)).status).toBe('DRAFT');

  const docx = await uploadTemplate(admin, draft, {
    name: 'maintenance-offer-template.docx', mimeType: DOCX, buffer: docxBytes,
  }, 'published_offer_docx', 'Published offer document');
  draft = await stream(admin, draft.id);
  const xlsx = await uploadTemplate(admin, draft, {
    name: 'maintenance-pricing-template.xlsx', mimeType: XLSX, buffer: xlsxBytes,
  }, 'published_pricing_xlsx', 'Published pricing workbook');
  draft = await stream(admin, draft.id);
  const docxRegion = docx.regions.find((region) => region.kind === 'PLACEHOLDER')!;
  const xlsxRegion = xlsx.regions.find((region) => ['NUMBER', 'CURRENCY', 'PERCENT'].includes(region.dataType))
    ?? xlsx.regions.find((region) => region.kind === 'FORMULA')!;
  const fields: components['schemas']['CanonicalFieldDefinition'][] = [
    { key: 'executive_summary', label: 'Executive summary', dataType: 'TEXT', required: true, sourcePolicy: 'SOURCE_REQUIRED' },
    { key: 'service_detail', label: 'Service detail', dataType: 'TEXT', required: true, sourcePolicy: 'SOURCE_REQUIRED' },
    { key: 'response_hours', label: 'Response hours', dataType: 'NUMBER', required: true, sourcePolicy: 'SOURCE_REQUIRED' },
    { key: 'service_rows', label: 'Service register', dataType: 'TABLE', required: true, sourcePolicy: 'SOURCE_REQUIRED' },
    { key: 'delivery_steps', label: 'Delivery timeline', dataType: 'LIST', required: true, sourcePolicy: 'SOURCE_REQUIRED' },
    { key: 'source_notes', label: 'Source evidence', dataType: 'TEXT', required: true, sourcePolicy: 'SOURCE_REQUIRED' },
    { key: 'total_price', label: 'Total price', dataType: 'CURRENCY', required: true, sourcePolicy: 'CALCULATED' },
  ];
  draft = await updateStream(admin, draft, {
    canonicalFields: fields,
    templateBindings: [
      { key: 'summary_docx_link', templateVersionId: docx.id, regionKey: docxRegion.regionKey, canonicalFieldKey: 'executive_summary', direction: 'BINDS_TO' },
      { key: 'response_xlsx_link', templateVersionId: xlsx.id, regionKey: xlsxRegion.regionKey, canonicalFieldKey: 'response_hours', direction: 'EXTRACTS_TO' },
    ],
    calculations: [{
      key: 'total_price_calculation',
      name: 'Total price',
      outputFieldKey: 'total_price',
      expression: {
        operator: 'ADD',
        operands: [
          { operator: 'INPUT', fieldKey: 'response_hours', operands: [] },
          { operator: 'INPUT', fieldKey: 'response_hours', operands: [] },
        ],
      },
      roundingScale: 2,
      missingInputBehavior: 'FAIL',
    }],
    webView: {
      key: 'primary_offer',
      name: 'Primary offer',
      sections: [
        { key: 'narrative', title: 'Executive narrative', componentType: 'RICH_TEXT', fieldKeys: ['executive_summary'], displayOrder: 0 },
        { key: 'service_facts', title: 'Service facts', componentType: 'KEY_VALUE', fieldKeys: ['service_detail'], displayOrder: 1 },
        { key: 'service_metrics', title: 'Service metrics', componentType: 'METRIC', fieldKeys: ['response_hours'], displayOrder: 2 },
        { key: 'service_register', title: 'Service register', componentType: 'TABLE', fieldKeys: ['service_rows'], displayOrder: 3 },
        { key: 'commercial_summary', title: 'Commercial summary', componentType: 'PRICING_TABLE', fieldKeys: ['total_price'], displayOrder: 4 },
        { key: 'delivery_timeline', title: 'Delivery timeline', componentType: 'TIMELINE', fieldKeys: ['delivery_steps'], displayOrder: 5 },
        { key: 'source_evidence', title: 'Source evidence', componentType: 'SOURCE_REFERENCE', fieldKeys: ['source_notes'], displayOrder: 6 },
      ],
    },
    deliverables: [
      { key: 'web_offer', kind: 'WEB_OFFER', required: true },
      { key: 'offer_docx', kind: 'DOCX', required: true, templateVersionId: docx.id },
      { key: 'pricing_xlsx', kind: 'XLSX', required: true, templateVersionId: xlsx.id },
      { key: 'traceability_manifest', kind: 'TRACEABILITY_MANIFEST', required: true },
    ],
  });

  await page.goto(`/admin/streams/${draft.streamKey}/versions/${draft.id}?step=review`);
  await expect(page.getByRole('heading', { name: 'Review', exact: true })).toBeVisible();
  await expect(page.getByText('All guided checks are complete.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Compiled web preview' })).toBeVisible();
  await expect(page.locator('app-structured-content').first()).toContainText('Service metrics');
  await expect(page.getByRole('button', { name: 'Publish stream' })).toBeEnabled();
  await page.getByRole('button', { name: 'Publish stream' }).click();
  await expect(page.getByText('PUBLISHED', { exact: true })).toBeVisible();

  const published = await stream(admin, draft.id);
  expect(published.status).toBe('PUBLISHED');
  expectSha256(published.definitionHash!);
  expectSha256(published.generationRuntime!.configurationHash!);
  expect(published.generationRuntime).toMatchObject({
    presetKey: 'spring-profile-default',
    presetVersion: 1,
    provider: runtimeOption.provider,
    model: runtimeOption.model,
    adapterVersion: 'spring-profile-v1',
  });
  expect(published.templates?.map((template) => template.sha256).sort())
    .toEqual([docx.sha256, xlsx.sha256].sort());
  const pinnedHash = published.definitionHash;
  const pinnedRuntimeHash = published.generationRuntime!.configurationHash;
  const pinnedModel = published.generationRuntime!.model!;
  const pinnedTemplateHashes = published.templates!.map((template) => template.sha256).sort();
  const nextModel = `${pinnedModel}-next`;
  const changedDefault = await expectJson<AiRuntimeOption>(
    await request.put('/api/test-support/runtime-default', {
      data: { provider: runtimeOption.provider, model: nextModel },
    }),
    200,
  );
  expect(changedDefault.model).toBe(nextModel);

  let successor = await expectJson<StreamVersion>(await admin.post(
    `/api/v1/admin/streams/${published.streamKey}/versions`, {
      headers: commandHeaders('studio-successor-after-publication'),
      data: { predecessorId: published.id },
    },
  ), 201);
  const replacement = await uploadTemplate(admin, successor, {
    name: 'maintenance-offer-template.docx', mimeType: DOCX, buffer: docxBytes,
  }, 'successor_replacement_docx', 'Successor replacement document');
  successor = await stream(admin, successor.id);
  expect(successor.draftRevision).toBe(1);
  const publishedSuccessor = await expectJson<StreamVersion>(
    await admin.post(`/api/v1/admin/stream-versions/${successor.id}/publish`, {
      headers: commandHeaders('studio-successor-publish-model-b'),
    }),
    200,
  );
  expect(publishedSuccessor).toMatchObject({
    status: 'PUBLISHED',
    predecessorId: published.id,
    generationRuntime: { provider: runtimeOption.provider, model: nextModel },
  });
  expectSha256(publishedSuccessor.definitionHash!);
  expectSha256(publishedSuccessor.generationRuntime!.configurationHash!);
  expect(publishedSuccessor.definitionHash).not.toBe(pinnedHash);
  expect(publishedSuccessor.generationRuntime!.configurationHash).not.toBe(pinnedRuntimeHash);
  expect(publishedSuccessor.templates?.some((template) => template.id === replacement.id)).toBe(true);

  const unchanged = await stream(admin, published.id);
  expect(unchanged.definitionHash).toBe(pinnedHash);
  expect(unchanged.generationRuntime!.configurationHash).toBe(pinnedRuntimeHash);
  expect(unchanged.generationRuntime!.model).toBe(pinnedModel);
  expect(unchanged.templates?.map((template) => template.sha256).sort()).toEqual(pinnedTemplateHashes);

  await page.goto(`/admin/streams/${published.streamKey}/versions/${published.id}?step=ai`);
  await expect(page.locator('.runtime-identity')).toContainText('Pinned runtime');
  await expect(page.locator('.runtime-identity strong')).toHaveText(pinnedModel);
  await expect(page.locator('.runtime-identity')).not.toContainText(nextModel);
  await page.goto(`/admin/streams/${publishedSuccessor.streamKey}/versions/${publishedSuccessor.id}?step=ai`);
  await expect(page.locator('.runtime-identity')).toContainText('Pinned runtime');
  await expect(page.locator('.runtime-identity strong')).toHaveText(nextModel);

  const author = requestAs(actors.author);
  const offer = await expectJson<Offer>(await author.post('/api/v1/offers', {
    headers: commandHeaders('schema-two-component-offer'),
    data: { streamVersionId: published.id, title: 'Complete structured web offer' },
  }), 201);
  const acceptedSource = await expectJson<SourceVersion>(
    await author.post(`/api/v1/offers/${offer.id}/source-versions`, {
      headers: commandHeaders('schema-two-component-source'),
      multipart: {
        inputDefinitionKey: 'requirements',
        logicalName: 'Structured offer requirements',
        file: { name: 'requirements.txt', mimeType: 'text/plain', buffer: structuredSourceBytes },
      },
    }),
    202,
  );
  const source = await waitForAttempt<SourceVersion>(
    author,
    `/api/v1/source-versions/${acceptedSource.id}`,
  );
  expect(source.status).toBe('SUCCEEDED');
  const acceptedGeneration = await expectJson<GenerationAttempt>(
    await author.post(`/api/v1/offers/${offer.id}/generation-attempts`, {
      headers: commandHeaders('schema-two-component-generation'),
      data: { mode: 'REPLAY' },
    }),
    202,
  );
  const generation = await waitForAttempt<GenerationAttempt>(
    author,
    `/api/v1/generation-attempts/${acceptedGeneration.id}`,
  );
  expect(generation.status).toBe('SUCCEEDED');
  expect(generation.generationRuntime).toMatchObject({
    provider: runtimeOption.provider,
    model: pinnedModel,
    configurationHash: pinnedRuntimeHash,
  });
  expect(generation.resultingRevisionId).toBeTruthy();
  const revision = await expectJson<Revision>(
    await author.get(`/api/v1/revisions/${generation.resultingRevisionId}`),
    200,
  );
  expect(revision.schemaVersion).toBe(2);
  const normalizedSections = (revision.normalizedContent as {
    sections: Array<{ componentType: string }>;
  }).sections;
  expect(normalizedSections.map(({ componentType }) => componentType)).toEqual([
    'RICH_TEXT',
    'KEY_VALUE',
    'METRIC',
    'TABLE',
    'PRICING_TABLE',
    'TIMELINE',
    'SOURCE_REFERENCE',
  ]);

  await asActor(actors.author);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`/offers/${offer.id}/workspace`);
  await expect(page.getByRole('heading', { name: 'Offer workspace' })).toBeVisible();
  await expectAllStructuredComponents(page);
  const sourceReference = page.getByRole('region', { name: 'Source evidence', exact: true });
  await expect(sourceReference).toContainText(source.id);
  await expect(sourceReference).toContainText(/Kind:|Start:|End:/);
  await page.setViewportSize({ width: 390, height: 844 });
  await expectAllStructuredComponents(page);

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`/offers/${offer.id}/revisions/${revision.id}`);
  const summaryField = page.getByLabel('Executive summary');
  await expect(summaryField).toBeVisible();
  await expect(page.getByLabel('Schema version')).toHaveCount(0);
  await expect(page.getByLabel('Web view key')).toHaveCount(0);
  await expect(page.getByLabel('Total price')).toHaveCount(0);
  await expect(page.getByText('1 calculated value is preserved automatically')).toBeVisible();
  const originalSummary = String((revision.normalizedContent as {
    fields: Record<string, unknown>;
  }).fields.executive_summary);
  const reviewedSummary = `${originalSummary} Author-reviewed service scope.`;
  await summaryField.fill(reviewedSummary);
  await page.getByLabel('Revision reason').fill('Clarify the executive scope and invalidate its prior citation.');
  await page.getByRole('button', { name: 'Create revision' }).click();
  await expect(page.getByRole('heading', { name: 'Historical revision' })).toBeVisible();
  const manualRevisionId = new URL(page.url()).pathname.split('/').at(-1)!;
  const manualRevision = await expectJson<Revision>(
    await author.get(`/api/v1/revisions/${manualRevisionId}`),
    200,
  );
  expect(manualRevision).toMatchObject({
    schemaVersion: 2,
    parentRevisionId: revision.id,
    changeReason: 'Clarify the executive scope and invalidate its prior citation.',
    changedFieldKeys: ['executive_summary'],
    affectedSectionKeys: ['narrative'],
  });
  const manualContent = manualRevision.normalizedContent as {
    fields: Record<string, unknown>;
    sections: Array<{ key: string; fields: Record<string, unknown> }>;
  };
  expect(manualContent.fields.executive_summary).toBe(reviewedSummary);
  expect(manualContent.sections.find((section) => section.key === 'narrative')?.fields.executive_summary)
    .toBe(reviewedSummary);
  const affectedUnit = manualRevision.contentUnits.find((unit) => unit.stableKey === 'narrative')!;
  const retainedUnit = manualRevision.contentUnits.find((unit) => unit.stableKey === 'service_facts')!;
  expect(affectedUnit).toMatchObject({ supportStatus: 'UNSUPPORTED', citations: [] });
  expect(retainedUnit.citations.length).toBeGreaterThan(0);
  expect(manualRevision.removedCitationIds?.length).toBeGreaterThan(0);
  expect(await expectJson<Revision>(await author.get(`/api/v1/revisions/${revision.id}`), 200)).toEqual(revision);
  await expect(page.locator('app-structured-content').first()).toContainText('Author-reviewed service scope.');
  await expect(page.getByLabel('Revision reason')).toHaveCount(0);

  await asActor(actors.admin);
  await page.goto('/admin/audit');
  await expect(page.getByRole('heading', { name: 'Audit evidence' })).toBeVisible();
  await expect(page.getByText('DUPLICATE_STREAM_VERSION', { exact: false }).first()).toBeVisible();
  await expect(page.getByText('UPLOAD_STREAM_TEMPLATE', { exact: false }).first()).toBeVisible();
  await expect(page.getByText('UPDATE_STREAM_VERSION_DRAFT', { exact: false }).first()).toBeVisible();
  await expect(page.getByText('PUBLISH_STREAM_VERSION', { exact: false }).first()).toBeVisible();
});
