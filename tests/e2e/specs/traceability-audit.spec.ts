import AxeBuilder from '@axe-core/playwright';

import { recordEvidence } from '../fixtures/evidence';
import { actors } from '../fixtures/actors';
import { expect, test } from '../fixtures/test';
import {
  approveRevision,
  commandHeaders,
  createFeedbackCandidate,
  createOfferWithProcessedSource,
  evaluateAndAcknowledge,
  expectJson,
  exportApprovedRevision,
  promoteCandidate,
  resetPlatform,
  waitForAttempt,
  type AttemptRecord,
  type OfferRecord,
  type ReviewOffer,
} from '../fixtures/workflow';

interface TraceRecord {
  offerId: string;
  activeRevisionId: string | null;
  currentExportAttempt: AttemptRecord | null;
  sourceVersions: Array<Record<string, unknown>>;
  generationAttempts: Array<Record<string, unknown>>;
  revisions: Array<Record<string, unknown>>;
  feedback: Array<Record<string, unknown>>;
  revisionDecisions: Array<Record<string, unknown>>;
  gateEvaluations: Array<Record<string, unknown>>;
  approvalDecisions: Array<Record<string, unknown>>;
  exportAttempts: Array<Record<string, unknown>>;
}

async function activateTraceLink(page: import('@playwright/test').Page, name: string): Promise<void> {
  const link = page.getByRole('list', { name: 'Offer lineage' }).getByRole('link', { name }).first();
  await link.focus();
  await expect(link).toBeFocused();
  await page.keyboard.press('Enter');
}

test('Complete trace and audit retain immutable user, system, failure, and package evidence', async ({
  page,
  request,
  requestAs,
  asActor,
  switchActor,
}, testInfo) => {
  test.setTimeout(120_000);
  recordEvidence(testInfo, [
    'PW-FR-029',
    'PW-FR-030',
    'PW-FR-061',
    'PW-FR-062',
    'PW-FR-063',
    'PW-US4-AS1',
    'PW-US4-AS2',
    'PW-US4-AS3',
    'PW-US4-AS4',
    'PW-US4-AS5',
    'PW-US4-AS6',
    'PW-US5-AS6',
    'PW-RT-05-S',
    'PW-RT-09-S',
    'PW-RT-14-S',
    'PW-RJ-SYSTEM-001',
  ]);
  await resetPlatform(request);
  const ready = await createOfferWithProcessedSource(requestAs, 'Traceable maintenance response');
  const author = requestAs(actors.author);
  const failedFault = await request.post('/api/test-support/faults', {
    data: { operation: 'REPLAY_AI', times: 1, code: 'TRACE_REPLAY_FAILURE' },
  });
  expect(failedFault.status()).toBe(204);
  const failedAccepted = await expectJson<AttemptRecord>(
    await author.post(`/api/v1/offers/${ready.offer.id}/generation-attempts`, {
      headers: commandHeaders('trace-failed-generation'),
      data: { mode: 'REPLAY' },
    }),
    202,
  );
  const failed = await waitForAttempt<AttemptRecord>(
    author,
    `/api/v1/generation-attempts/${failedAccepted.id}`,
  );
  expect(failed.status).toBe('FAILED');

  const accepted = await expectJson<AttemptRecord>(
    await author.post(`/api/v1/offers/${ready.offer.id}/generation-attempts`, {
      headers: commandHeaders('trace-success-generation'),
      data: { mode: 'REPLAY' },
    }),
    202,
  );
  const succeeded = await waitForAttempt<AttemptRecord>(
    author,
    `/api/v1/generation-attempts/${accepted.id}`,
  );
  expect(succeeded.status).toBe('SUCCEEDED');
  const offer = await expectJson<OfferRecord>(await author.get(`/api/v1/offers/${ready.offer.id}`), 200);
  const revision = await expectJson<ReviewOffer['revision']>(
    await author.get(`/api/v1/revisions/${succeeded.resultingRevisionId}`),
    200,
  );
  const review: ReviewOffer = { offer, source: ready.source, attempt: succeeded, revision };
  const promoted = await promoteCandidate(requestAs, await createFeedbackCandidate(requestAs, review));
  const governed = await evaluateAndAcknowledge(requestAs, promoted);
  const approved = await approveRevision(requestAs, governed);
  const exported = await exportApprovedRevision(requestAs, approved);
  expect(exported.status).toBe('SUCCEEDED');

  const traceBefore = await expectJson<TraceRecord>(
    await author.get(`/api/v1/offers/${ready.offer.id}/trace`),
    200,
  );
  expect(traceBefore.offerId).toBe(ready.offer.id);
  expect(traceBefore.activeRevisionId).toBe(promoted.candidate.id);
  expect(traceBefore.currentExportAttempt).toMatchObject({
    id: exported.id,
    revisionId: promoted.candidate.id,
    status: 'SUCCEEDED',
  });
  expect(traceBefore.sourceVersions).toHaveLength(1);
  expect(traceBefore.generationAttempts).toHaveLength(3);
  expect(traceBefore.revisions.length).toBeGreaterThanOrEqual(2);
  expect(traceBefore.feedback).toHaveLength(1);
  expect(traceBefore.revisionDecisions).toHaveLength(1);
  expect(traceBefore.gateEvaluations).toHaveLength(1);
  expect(traceBefore.approvalDecisions).toHaveLength(1);
  expect(traceBefore.exportAttempts).toHaveLength(1);
  expect(traceBefore.generationAttempts.every((attempt) => Boolean(attempt.initiatedBy))).toBe(true);
  expect(traceBefore.revisions.every((item) => Boolean(item.createdBy))).toBe(true);
  expect(traceBefore.feedback.every((item) => Boolean(item.createdBy))).toBe(true);
  expect(traceBefore.revisionDecisions.every((item) => Boolean(item.decidedBy))).toBe(true);
  expect(traceBefore.gateEvaluations.every((attempt) => Boolean(attempt.initiatedBy))).toBe(true);
  expect(traceBefore.approvalDecisions.every((decision) => Boolean(decision.decidedBy))).toBe(true);
  expect(traceBefore.exportAttempts.every((attempt) => Boolean(attempt.initiatedBy))).toBe(true);
  await asActor(actors.author);
  await page.goto(`/offers/${ready.offer.id}/trace`);
  await expect(page.getByRole('heading', { name: 'Offer trace' })).toBeVisible();
  const lineage = page.getByRole('list', { name: 'Offer lineage' });
  for (const stage of [
    'Source intake',
    'Generation',
    'Revision',
    'Feedback',
    'Review',
    'Governance',
    'Approval',
    'Export',
  ]) {
    await expect(lineage).toContainText(stage);
  }
  await expect(lineage.getByText('FAILED', { exact: true })).toBeVisible();
  await expect(lineage.getByText('SUCCEEDED', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Integrity summary' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Current traceability manifest' })).toBeVisible();
  await expect(page.getByText(exported.assets?.find((asset) => asset.kind === 'DOCX')?.sha256 ?? '')).toBeVisible();

  await activateTraceLink(page, 'Open sources');
  await expect(page.getByRole('heading', { name: 'Source intake' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Offer trace' })).toBeVisible();
  await activateTraceLink(page, 'Open workspace');
  await expect(page.getByRole('heading', { name: 'Offer workspace' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Offer trace' })).toBeVisible();
  await activateTraceLink(page, 'Open revision');
  await expect(page.getByRole('heading', { name: 'Offer revision' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Offer trace' })).toBeVisible();

  await switchActor(actors.reviewer);
  await page.goto(`/offers/${ready.offer.id}/trace`);
  await activateTraceLink(page, 'Open governance');
  await expect(page.getByRole('heading', { name: 'Offer governance' })).toBeVisible();
  await switchActor(actors.approver);
  await page.goto(`/offers/${ready.offer.id}/trace`);
  await activateTraceLink(page, 'Open exports');
  await expect(page.getByRole('heading', { name: 'Offer exports' })).toBeVisible();
  await switchActor(actors.author);
  await page.goto(`/offers/${ready.offer.id}/trace`);
  await expect(page.getByRole('list', { name: 'Offer lineage' })).toContainText('Export');

  await page.reload();
  await expect(page.getByRole('list', { name: 'Offer lineage' })).toContainText('TRACE_REPLAY_FAILURE');
  const traceAfterReload = await expectJson<TraceRecord>(
    await author.get(`/api/v1/offers/${ready.offer.id}/trace`),
    200,
  );
  expect(traceAfterReload).toEqual(traceBefore);

  await page.getByRole('link', { name: 'Workspace', exact: true }).click();
  const replayAttempt = page.locator('details').filter({ hasText: 'REPLAY' }).first();
  if ((await replayAttempt.getAttribute('open')) === null) {
    await replayAttempt.locator('summary').click();
  }
  for (const label of [
    'Attempt',
    'Policy',
    'Retrieval snapshot',
    'Retrieval integrity',
    'Embedding model',
    'Retrieval query',
    'Retrieval inputs',
    'Prompt',
    'Skill',
    'Replay package',
    'Provider',
    'Model',
    'Input hash',
    'Output hash',
    'Prompt tokens',
    'Completion tokens',
    'Initiated by',
    'Resulting revision',
    'Started',
    'Completed',
    'Selected evidence',
  ]) {
    await expect(replayAttempt.locator('dt').getByText(label, { exact: true })).toBeVisible();
  }
  await page.getByRole('link', { name: 'Open revision' }).click();
  await expect(page.getByRole('heading', { name: 'Offer revision' })).toBeVisible();
  const details = page.locator('details').first();
  await details.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(details.getByText('Source version', { exact: true })).toBeVisible();
  await page.getByRole('navigation', { name: 'Offer views' }).getByRole('link', { name: 'Trace' }).click();
  await expect(page.getByRole('list', { name: 'Offer lineage' })).toContainText('Export');

  const traceAccessibility = await new AxeBuilder({ page }).include('main').analyze();
  expect(traceAccessibility.violations.filter((violation) => ['serious', 'critical'].includes(violation.impact ?? '')))
    .toEqual([]);

  const originalRevision = await expectJson<ReviewOffer['revision']>(
    await author.get(`/api/v1/revisions/${promoted.candidate.id}`),
    200,
  );
  const deleteRevision = await author.delete(`/api/v1/revisions/${promoted.candidate.id}`);
  expect(deleteRevision.status()).toBe(405);
  const mutateRevision = await author.put(`/api/v1/revisions/${promoted.candidate.id}`, {
    data: { normalizedContent: { forged: true } },
  });
  expect(mutateRevision.status()).toBe(405);
  const afterMutationProbe = await expectJson<ReviewOffer['revision']>(
    await author.get(`/api/v1/revisions/${promoted.candidate.id}`),
    200,
  );
  expect(afterMutationProbe.contentHash).toBe(originalRevision.contentHash);
  const correction = await expectJson<ReviewOffer['revision']>(
    await author.post(`/api/v1/revisions/${promoted.candidate.id}/manual-revisions`, {
      headers: commandHeaders('trace-correction'),
      data: {
        reason: 'Append a correction without mutating historical evidence.',
        expectedActiveRevisionId: promoted.candidate.id,
        normalizedContent: {
          ...(originalRevision.normalizedContent as Record<string, unknown>),
          correction: 'Recorded as an immutable child.',
        },
      },
    }),
    201,
  );
  expect(correction.id).not.toBe(promoted.candidate.id);
  expect(correction.parentRevisionId).toBe(promoted.candidate.id);

  await switchActor(actors.admin);
  await page.goto('/admin/audit');
  await expect(page.getByRole('heading', { name: 'Audit evidence' })).toBeVisible();
  const systemCompletion = page.locator('details').filter({ hasText: 'COMPLETE_GENERATION_ATTEMPT' }).first();
  await systemCompletion.locator('summary').click();
  await expect(systemCompletion.getByText('SYSTEM_PROCESS', { exact: true })).toBeVisible();
  await expect(systemCompletion.getByText('Initiating actor', { exact: true })).toBeVisible();
  await expect(systemCompletion.getByText('Correlation', { exact: true })).toBeVisible();
  await expect(systemCompletion.getByText(/^[a-f0-9]{64}$/)).toBeVisible();
  const replayCommand = page.locator('details').filter({ hasText: 'CREATE_GENERATION_ATTEMPT' }).first();
  await replayCommand.locator('summary').click();
  await expect(replayCommand).toContainText('USER');
  await expect(replayCommand).toContainText('REPLAY');

  const audit = await expectJson<Array<Record<string, unknown>>>(
    await requestAs(actors.admin).get('/api/v1/audit-events'),
    200,
  );
  const systemEvents = audit.filter((event) => event.actorType === 'SYSTEM_PROCESS');
  expect(systemEvents.length).toBeGreaterThanOrEqual(5);
  expect(systemEvents.every((event) => Boolean(event.initiatingActorId))).toBe(true);
  expect(new Set(audit.map((event) => event.eventHash)).size).toBe(audit.length);
  expect(audit.every((event) => /^[a-f0-9]{64}$/.test(String(event.eventHash)))).toBe(true);
  for (let index = 1; index < audit.length; index += 1) {
    expect(audit[index].previousEventHash, `audit event ${index} extends the immutable chain`)
      .toBe(audit[index - 1].eventHash);
  }
  const auditAccessibility = await new AxeBuilder({ page }).include('main').analyze();
  expect(auditAccessibility.violations.filter((violation) => ['serious', 'critical'].includes(violation.impact ?? '')))
    .toEqual([]);
});
