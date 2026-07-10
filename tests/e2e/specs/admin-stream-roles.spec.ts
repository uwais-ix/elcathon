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

const policyVersionId = '10000000-0000-0000-0000-000000000011';
const replayPackageVersionId = '10000000-0000-0000-0000-000000000012';
const docxTemplateVersionId = '10000000-0000-0000-0000-000000000013';
const xlsxTemplateVersionId = '10000000-0000-0000-0000-000000000014';

const inputs = [
  {
    key: 'requirements',
    name: 'Customer requirements',
    required: true,
    acceptedMediaTypes: ['text/plain', 'text/markdown'],
    maxSizeBytes: 1_000_000,
  },
];
const deliverables = [
  { key: 'web_offer', kind: 'WEB_OFFER', required: true },
  { key: 'offer_docx', kind: 'DOCX', required: true, templateVersionId: docxTemplateVersionId },
  { key: 'pricing_xlsx', kind: 'XLSX', required: true, templateVersionId: xlsxTemplateVersionId },
  { key: 'traceability_manifest', kind: 'TRACEABILITY_MANIFEST', required: true },
];
const gates = [
  {
    key: 'source_grounding',
    name: 'Source grounding',
    severity: 'BLOCKING',
    ruleType: 'NO_UNSUPPORTED_CONTENT',
    ruleConfig: {},
  },
  {
    key: 'review_acknowledgement',
    name: 'Review acknowledgement',
    severity: 'ADVISORY',
    ruleType: 'REVIEW_REQUIRED',
    ruleConfig: {},
  },
];

test('Admin publishes, succeeds, retires, and preserves pinned offers and role history', async ({
  page,
  request,
  requestAs,
  asActor,
  switchActor,
  diagnostics,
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
  ]);
  await resetPlatform(request);
  await asActor(actors.admin);
  await page.goto('/admin/streams');
  await expect(page.getByRole('heading', { name: 'Manage streams' })).toBeVisible();
  await expect(page.getByRole('table', { name: 'Administrative stream versions' })).toContainText(
    'light_maintenance_response',
  );

  await page.getByLabel('Stream key').fill('facility_response');
  await page.getByLabel('Name').fill('Facility response');
  await page.getByLabel('Description').fill('A governed facilities maintenance response.');
  await page.getByRole('button', { name: 'Create draft' }).click();
  await expect(page.getByRole('heading', { name: 'Stream version' })).toBeVisible();
  const v1Id = page.url().split('/').at(-1)!;

  diagnostics.allowHttpFailure(/\/api\/v1\/admin\/stream-versions\/[^/]+\/publish$/, 422);
  await page.getByRole('button', { name: 'Publish version' }).click();
  const definitionAlert = page.getByRole('alert');
  const expectedDefinitionViolations = [
    ['generationPolicyVersionId', 'A valid generation policy version is required.'],
    ['replayPackageVersionId', 'A valid replay package version is required.'],
    ['inputs', 'At least one source input is required.'],
    ['deliverables', 'At least one deliverable is required.'],
    ['deliverables.DOCX', 'The DOCX deliverable is required for the first stream.'],
    ['deliverables.TRACEABILITY_MANIFEST', 'The TRACEABILITY_MANIFEST deliverable is required for the first stream.'],
    ['deliverables.WEB_OFFER', 'The WEB_OFFER deliverable is required for the first stream.'],
    ['deliverables.XLSX', 'The XLSX deliverable is required for the first stream.'],
    ['gates', 'At least one gate is required.'],
  ] as const;
  await expect(definitionAlert.getByRole('listitem')).toHaveCount(expectedDefinitionViolations.length);
  const actualDefinitionViolations = (await definitionAlert.getByRole('listitem').allTextContents())
    .map((text) => text.replace(/\s+/g, ' ').trim());
  expect(actualDefinitionViolations).toEqual(
    expectedDefinitionViolations.map(([field, message]) => `${field}: ${message}`),
  );
  const admin = requestAs(actors.admin);
  const invalidDraft = await expectJson<Array<Record<string, unknown>>>(
    await admin.get('/api/v1/admin/streams?status=DRAFT'),
    200,
  );
  expect(invalidDraft.find((version) => version.id === v1Id)?.status).toBe('DRAFT');

  await page.getByLabel('Generation policy version ID').fill(policyVersionId);
  await page.getByLabel('Replay package version ID').fill(replayPackageVersionId);
  await page.getByLabel('Input definitions (JSON)').fill(JSON.stringify(inputs, null, 2));
  await page.getByLabel('Deliverable definitions (JSON)').fill(JSON.stringify(deliverables, null, 2));
  await page.getByLabel('Gate definitions (JSON)').fill(JSON.stringify(gates, null, 2));
  await page.getByRole('button', { name: 'Save draft' }).click();
  await page.getByRole('button', { name: 'Publish version' }).click();
  await expect(page.getByText('PUBLISHED', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save draft' })).toHaveCount(0);
  const definitionHash = page.getByText(/^[a-f0-9]{64}$/);
  await expect(definitionHash).toBeVisible();
  const publishedDefinitionHash = (await definitionHash.textContent())!.trim();

  const immutableMutation = await admin.put(`/api/v1/admin/stream-versions/${v1Id}`, {
    headers: commandHeaders('mutate-published-version'),
    data: {
      name: 'Illicit published mutation',
      description: 'This payload must never replace the published definition.',
      generationPolicyVersionId: policyVersionId,
      replayPackageVersionId,
      inputs,
      deliverables,
      gates,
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
  await expect(page.getByText(publishedDefinitionHash, { exact: true })).toBeVisible();

  const pinnedOffer = await expectJson<OfferRecord>(await requestAs(actors.author).post('/api/v1/offers', {
    headers: commandHeaders('pinned-facility-offer'),
    data: { streamVersionId: v1Id, title: 'Pinned facility offer' },
  }), 201);

  await page.getByRole('link', { name: 'Back to streams' }).click();
  const publishedV1Row = page.getByRole('row').filter({ hasText: 'facility_response' }).filter({ hasText: 'Version 1' });
  await publishedV1Row.getByRole('button', { name: 'Create successor' }).click();
  await expect(page.getByRole('heading', { name: 'Stream version' })).toBeVisible();
  const v2Id = page.url().split('/').at(-1)!;
  expect(v2Id).not.toBe(v1Id);
  await expect(page.getByLabel('Name')).toHaveValue('Facility response');
  await page.getByLabel('Name').fill('Facility response v2');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await page.getByRole('button', { name: 'Publish version' }).click();
  await expect(page.getByText('PUBLISHED', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Back to streams' }).click();

  await page.getByLabel('Retirement reason').fill('Version 2 supersedes this definition.');
  const retireV1Row = page.getByRole('row').filter({ hasText: 'facility_response' }).filter({ hasText: 'Version 1' });
  await retireV1Row.getByRole('button', { name: 'Retire' }).click();
  await expect(retireV1Row.getByText('RETIRED', { exact: true })).toBeVisible();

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
