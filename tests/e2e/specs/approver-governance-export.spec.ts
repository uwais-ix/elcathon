import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

import { recordEvidence } from '../fixtures/evidence';
import { actors } from '../fixtures/actors';
import { expect, test } from '../fixtures/test';
import {
  approveRevision,
  commandHeaders,
  createFeedbackCandidate,
  createOfferReadyForReview,
  createOfferWithProcessedSource,
  evaluateAndAcknowledge,
  expectJson,
  exportApprovedRevision,
  promoteCandidate,
  resetPlatform,
  waitForAttempt,
  type AttemptRecord,
  type GovernedOffer,
  type OfferRecord,
  type ReviewOffer,
} from '../fixtures/workflow';

test('Approver verifies governance and downloads one revision-consistent package', async ({
  page,
  request,
  requestAs,
  asActor,
  switchActor,
}, testInfo) => {
  test.setTimeout(180_000);
  recordEvidence(testInfo, [
    'PW-FR-008',
    'PW-FR-009',
    'PW-FR-041',
    'PW-FR-042',
    'PW-FR-043',
    'PW-FR-045',
    'PW-FR-046',
    'PW-FR-047',
    'PW-FR-050',
    'PW-FR-051',
    'PW-FR-056',
    'PW-FR-057',
    'PW-US3-AS1',
    'PW-US3-AS3',
    'PW-US3-AS4',
    'PW-US3-AS6',
    'PW-US3-AS7',
    'PW-US3-AS10',
    'PW-US3-AS11',
    'PW-RT-07-S',
    'PW-RT-08-S',
    'PW-TR-07-S',
    'PW-TR-08-S',
    'PW-TR-10-S',
    'PW-TR-11-S',
    'PW-TR-13-S',
    'PW-TR-13-F',
    'PW-RJ-APPROVER-001',
  ]);
  await resetPlatform(request);
  const review = await createOfferReadyForReview(requestAs, 'Governed export response');
  const candidate = await createFeedbackCandidate(requestAs, review);
  const promoted = await promoteCandidate(requestAs, candidate);
  await asActor(actors.reviewer);

  await page.goto(`/offers/${review.offer.id}/governance`);
  await expect(page.getByRole('heading', { name: 'Offer governance' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No gate evaluations' })).toBeVisible();
  await page.getByRole('button', { name: 'Evaluate gates' }).click();
  await expect(page.getByText('PASS', { exact: true })).toBeVisible();
  await expect(page.getByText('WARNING', { exact: true })).toBeVisible();
  await page.getByLabel('Advisory acknowledgement reason').fill(
    'Reviewer verified the warning against the cited source.',
  );
  await page.getByRole('button', { name: /Acknowledge advisory gate/ }).click();
  await expect(page.getByText('Acknowledged', { exact: true })).toBeVisible();

  await switchActor(actors.approver);
  await page.goto(`/offers/${review.offer.id}/governance`);
  await expect(page.getByText('Acknowledged', { exact: true })).toBeVisible();
  await page.getByLabel('Decision reason').fill(
    'Independent approval after revision-specific gate review.',
  );
  await page.getByRole('button', { name: 'Approve revision' }).click();
  await expect(page.getByText('APPROVED', { exact: true }).first()).toBeVisible();

  await page.getByRole('navigation', { name: 'Offer views' }).getByRole('link', { name: 'Exports' }).click();
  await expect(page.getByRole('heading', { name: 'Required package' })).toContainText(
    'Required package',
  );
  await expect(page.getByText(/DOCX, XLSX, and traceability manifest/)).toBeVisible();
  await page.getByRole('button', { name: 'Start final export' }).click();
  await expect(page.getByText('SUCCEEDED', { exact: true })).toBeVisible();

  const approver = requestAs(actors.approver);
  const offer = await expectJson<OfferRecord>(await approver.get(`/api/v1/offers/${review.offer.id}`), 200);
  expect(offer.state).toBe('COMPLETE');
  expect(offer.activeRevisionId).toBe(promoted.candidate.id);
  const attempts = await expectJson<AttemptRecord[]>(
    await approver.get(`/api/v1/revisions/${promoted.candidate.id}/export-attempts`),
    200,
  );
  expect(attempts).toHaveLength(1);
  expect(attempts[0].status).toBe('SUCCEEDED');
  expect(attempts[0].assets).toHaveLength(3);
  expect(attempts[0].assets?.map((asset) => asset.kind).sort()).toEqual([
    'DOCX',
    'TRACEABILITY_MANIFEST',
    'XLSX',
  ]);

  for (const asset of attempts[0].assets ?? []) {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: `Download ${asset.kind}` }).click(),
    ]);
    const path = await download.path();
    expect(path).toBeTruthy();
    const bytes = readFileSync(path!);
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(asset.sha256);
    if (asset.kind === 'TRACEABILITY_MANIFEST') {
      const manifest = JSON.parse(bytes.toString('utf8')) as Record<string, unknown>;
      expect(manifest).toMatchObject({
        schemaVersion: 2,
        offerId: review.offer.id,
        revisionId: promoted.candidate.id,
        approvalDecisionId: expect.any(String),
        exportAttemptId: attempts[0].id,
        offer: { id: review.offer.id },
        streamVersion: { id: review.offer.streamVersionId, definitionHash: expect.stringMatching(/^[a-f0-9]{64}$/) },
        exportedRevision: { id: promoted.candidate.id, contentHash: promoted.candidate.contentHash },
        exportAttempt: { id: attempts[0].id, status: 'SUCCEEDED', assets: expect.any(Array) },
        manifestAsset: {
          id: asset.id,
          kind: 'TRACEABILITY_MANIFEST',
          sha256: null,
          sha256Authority: 'ExportAsset.sha256',
        },
        auditCoverage: {
          completionEvent: { action: 'COMPLETE_EXPORT_ATTEMPT', recordedAfterManifest: true },
        },
      });
      for (const collection of [
        'revisionHistory',
        'sources',
        'generationAttempts',
        'citations',
        'citationHistory',
        'feedback',
        'revisionDecisions',
        'gateEvaluations',
        'approvalDecisions',
        'exportAttempts',
        'assets',
        'auditEvents',
      ]) {
        expect(manifest[collection], `${collection} is retained in the manifest`).toEqual(expect.any(Array));
        expect((manifest[collection] as unknown[]).length, `${collection} is not an empty placeholder`)
          .toBeGreaterThan(0);
      }
      expect((manifest.assets as Array<Record<string, unknown>>).map((entry) => entry.kind).sort())
        .toEqual(['DOCX', 'XLSX']);
      expect((manifest.exportAttempt as Record<string, unknown>).assets).toEqual(expect.arrayContaining([
        expect.objectContaining({ kind: 'DOCX', status: 'AVAILABLE' }),
        expect.objectContaining({ kind: 'XLSX', status: 'AVAILABLE' }),
        expect.objectContaining({ kind: 'TRACEABILITY_MANIFEST', status: 'AVAILABLE' }),
      ]));
      const integrity = manifest.integrity as Record<string, unknown>;
      expect(integrity).toMatchObject({
        streamDefinitionSha256: expect.stringMatching(/^[a-f0-9]{64}$/),
        revisionContentSha256: promoted.candidate.contentHash,
        renderPayloadSha256: attempts[0].renderPayloadHash,
        assetSha256: {
          DOCX: attempts[0].assets?.find((entry) => entry.kind === 'DOCX')?.sha256,
          XLSX: attempts[0].assets?.find((entry) => entry.kind === 'XLSX')?.sha256,
        },
      });
    } else {
      expect(bytes.subarray(0, 2).toString('ascii')).toBe('PK');
    }
  }

  await page.goto(`/offers/${review.offer.id}/overview`);
  const completionAction = page.getByRole('link', { name: 'Review completion trace' });
  await expect(completionAction).toHaveAttribute('href', `/offers/${review.offer.id}/trace`);
  const approverViews = page.locator('aside.next-views');
  await expect(approverViews.getByRole('link', { name: 'Offer' })).toHaveCount(0);
  await expect(approverViews.getByRole('link', { name: 'Review' }))
    .toHaveAttribute('href', `/offers/${review.offer.id}/revisions/${promoted.candidate.id}`);
  await expect(approverViews.getByRole('link', { name: 'Checks' }))
    .toHaveAttribute('href', `/offers/${review.offer.id}/governance`);
  await completionAction.click();
  await expect(page.getByRole('heading', { name: 'Offer trace' })).toBeVisible();

  await switchActor(actors.author);
  await page.goto(`/offers/${review.offer.id}/workspace`);
  await expect(page.getByRole('button', { name: 'Generate revision' })).toBeDisabled();
  await page.getByRole('navigation', { name: 'Offer views' }).getByRole('link', { name: 'Trace' }).click();
  await expect(page.getByRole('heading', { name: 'Chronological lineage' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Integrity summary' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Current traceability manifest' })).toBeVisible();
  await expect(page.getByRole('link', { name: promoted.candidate.id, exact: true })).toBeVisible();

  const completedOffer = await expectJson<OfferRecord>(
    await approver.get(`/api/v1/offers/${review.offer.id}`),
    200,
  );
  const successorBase: ReviewOffer = {
    ...review,
    offer: completedOffer,
    revision: promoted.candidate as ReviewOffer['revision'],
    attempt: candidate.candidateAttempt,
  };
  const successorA = await createFeedbackCandidate(requestAs, successorBase);
  const successorB = await createFeedbackCandidate(requestAs, successorBase);
  const successorPromoted = await promoteCandidate(requestAs, successorA);
  const staleDecision = await requestAs(actors.reviewer).post(
    `/api/v1/revisions/${successorB.candidate.id}/decisions`,
    {
      headers: commandHeaders('stale-successor'),
      data: {
        outcome: 'PROMOTED',
        reason: 'This older-base successor must remain stale.',
        expectedActiveRevisionId: promoted.candidate.id,
      },
    },
  );
  expect(staleDecision.status()).toBe(409);
  const latest = await expectJson<OfferRecord>(
    await requestAs(actors.reviewer).get(`/api/v1/offers/${review.offer.id}`),
    200,
  );
  expect(latest.state).toBe('GATES_PENDING');
  expect(latest.activeRevisionId).toBe(successorA.candidate.id);
  expect(await expectJson<unknown[]>(
    await approver.get(`/api/v1/revisions/${successorA.candidate.id}/approval-decisions`),
    200,
  )).toEqual([]);
  expect(await expectJson<unknown[]>(
    await approver.get(`/api/v1/revisions/${successorA.candidate.id}/export-attempts`),
    200,
  )).toEqual([]);
  const historicalExports = await expectJson<AttemptRecord[]>(
    await approver.get(`/api/v1/revisions/${promoted.candidate.id}/export-attempts`),
    200,
  );
  expect(historicalExports[0].id).toBe(attempts[0].id);

  const traceBeforeSuccessorExport = await expectJson<{
    activeRevisionId: string;
    currentExportAttempt: AttemptRecord | null;
    exportAttempts: AttemptRecord[];
  }>(await approver.get(`/api/v1/offers/${review.offer.id}/trace`), 200);
  expect(traceBeforeSuccessorExport.activeRevisionId).toBe(successorA.candidate.id);
  expect(traceBeforeSuccessorExport.currentExportAttempt).toBeNull();
  expect(traceBeforeSuccessorExport.exportAttempts.map((attempt) => attempt.id)).toContain(attempts[0].id);

  const successorGoverned = await evaluateAndAcknowledge(requestAs, successorPromoted);
  const successorApproved = await approveRevision(requestAs, successorGoverned);
  const successorExport = await exportApprovedRevision(requestAs, successorApproved);
  expect(successorExport.status).toBe('SUCCEEDED');
  expect(successorExport.id).not.toBe(attempts[0].id);

  const traceAfterSuccessorExport = await expectJson<{
    activeRevisionId: string;
    currentExportAttempt: AttemptRecord | null;
    exportAttempts: AttemptRecord[];
  }>(await approver.get(`/api/v1/offers/${review.offer.id}/trace`), 200);
  expect(traceAfterSuccessorExport.activeRevisionId).toBe(successorA.candidate.id);
  expect(traceAfterSuccessorExport.currentExportAttempt).toMatchObject({
    id: successorExport.id,
    revisionId: successorA.candidate.id,
    status: 'SUCCEEDED',
  });
  expect(traceAfterSuccessorExport.exportAttempts.map((attempt) => attempt.id)).toEqual(
    expect.arrayContaining([attempts[0].id, successorExport.id]),
  );

  await page.goto(`/offers/${review.offer.id}/trace`);
  await expect(page.getByRole('heading', { name: 'Current traceability manifest' })).toBeVisible();
  await expect(page.getByRole('link', { name: successorA.candidate.id, exact: true })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Offer lineage' })).toContainText(attempts[0].id);
  await expect(page.getByRole('list', { name: 'Offer lineage' })).toContainText(successorExport.id);
});

test('Blocking gates, rejection, and actor separation cannot advance governance', async ({
  page,
  request,
  requestAs,
  asActor,
  switchActor,
  diagnostics,
}, testInfo) => {
  test.setTimeout(120_000);
  recordEvidence(testInfo, [
    'PW-FR-026',
    'PW-FR-027',
    'PW-FR-044',
    'PW-FR-048',
    'PW-FR-049',
    'PW-FR-052',
    'PW-US1-AS6',
    'PW-US3-AS2',
    'PW-US3-AS5',
    'PW-TR-07-F',
    'PW-TR-08-F',
    'PW-TR-09-S',
    'PW-TR-09-F',
    'PW-TR-10-F',
    'PW-RJ-MULTIROLE-001',
  ]);
  await resetPlatform(request);
  const unsupported = await createOfferWithProcessedSource(
    requestAs,
    'Unsupported claim response',
    {
      name: 'unsupported-requirements.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(
        'Maintain the cooling plant.\nUNSUPPORTED_CLAIM: Guarantee a gold certification without evidence.\n',
      ),
    },
  );
  const author = requestAs(actors.author);
  const generation = await expectJson<AttemptRecord>(
    await author.post(`/api/v1/offers/${unsupported.offer.id}/generation-attempts`, {
      headers: commandHeaders('unsupported-generation'),
      data: { mode: 'REPLAY' },
    }),
    202,
  );
  const terminal = await waitForAttempt<AttemptRecord>(
    author,
    `/api/v1/generation-attempts/${generation.id}`,
  );
  expect(terminal.status).toBe('SUCCEEDED');
  await asActor(actors.author);
  await page.goto(`/offers/${unsupported.offer.id}/revisions/${terminal.resultingRevisionId}`);
  await expect(page.getByText('UNSUPPORTED', { exact: true })).toBeVisible();
  await expect(page.getByText(/No citations are attached/)).toBeVisible();

  await switchActor(actors.reviewer);
  await page.goto(`/offers/${unsupported.offer.id}/governance`);
  await page.getByRole('button', { name: 'Evaluate gates' }).click();
  await expect(page.getByText('FAIL', { exact: true })).toBeVisible();
  await expect(page.getByText(/Blocking gate failures must be resolved/)).toBeVisible();
  await switchActor(actors.approver);
  await page.goto(`/offers/${unsupported.offer.id}/governance`);
  await page.getByLabel('Decision reason').fill('This approval must remain blocked.');
  await expect(page.getByRole('button', { name: 'Approve revision' })).toBeDisabled();
  await page.goto(`/offers/${unsupported.offer.id}/exports`);
  await expect(page.getByRole('button', { name: 'Start final export' })).toBeDisabled();
  expect(await expectJson<unknown[]>(
    await requestAs(actors.approver).get(
      `/api/v1/revisions/${terminal.resultingRevisionId}/export-attempts`,
    ),
    200,
  )).toEqual([]);

  const separationBase = await createOfferReadyForReview(requestAs, 'Separation response');
  const multi = requestAs(actors.multiRole);
  const feedback = await expectJson<{ id: string }>(
    await multi.post(`/api/v1/revisions/${separationBase.revision.id}/feedback`, {
      headers: commandHeaders('multi-feedback'),
      data: {
        category: 'COMPLETENESS',
        severity: 'MEDIUM',
        requestedChange: 'Add an independently reviewed service window.',
        expectedOutcome: 'A candidate is available for governance.',
      },
    }),
    201,
  );
  const multiGeneration = await expectJson<AttemptRecord>(
    await multi.post(`/api/v1/offers/${separationBase.offer.id}/generation-attempts`, {
      headers: commandHeaders('multi-generation'),
      data: {
        mode: 'REPLAY',
        baseRevisionId: separationBase.revision.id,
        feedbackIds: [feedback.id],
      },
    }),
    202,
  );
  const multiCandidateAttempt = await waitForAttempt<AttemptRecord>(
    multi,
    `/api/v1/generation-attempts/${multiGeneration.id}`,
  );
  const multiCandidateId = multiCandidateAttempt.resultingRevisionId!;
  await expectJson<unknown>(await multi.post(`/api/v1/revisions/${multiCandidateId}/decisions`, {
    headers: commandHeaders('multi-promote'),
    data: {
      outcome: 'PROMOTED',
      reason: 'Multi-role actor promotes this candidate.',
      expectedActiveRevisionId: separationBase.revision.id,
    },
  }), 201);
  const gate = await expectJson<AttemptRecord>(
    await multi.post(`/api/v1/revisions/${multiCandidateId}/gate-evaluations`, {
      headers: commandHeaders('multi-gates'),
    }),
    202,
  );
  const multiGates = await waitForAttempt<GovernedOffer['gateAttempt']>(
    multi,
    `/api/v1/gate-evaluation-attempts/${gate.id}`,
  );
  const warning = multiGates.results.find((result) => result.severity === 'ADVISORY');
  await expectJson<unknown>(await multi.post(`/api/v1/gate-results/${warning!.id}/acknowledgements`, {
    headers: commandHeaders('multi-ack'),
    data: { reason: 'The multi-role reviewer acknowledges the advisory result.' },
  }), 201);
  await switchActor(actors.multiRole);
  await page.goto(`/offers/${separationBase.offer.id}/governance`);
  await page.getByLabel('Decision reason').fill('A promoter cannot approve their own candidate.');
  diagnostics.allowHttpFailure(/\/api\/v1\/revisions\/[^/]+\/approval-decisions$/, 403);
  await page.getByRole('button', { name: 'Approve revision' }).click();
  await expect(page.getByRole('alert')).toContainText(/separation|cannot approve/i);
  expect(await expectJson<unknown[]>(
    await multi.get(`/api/v1/revisions/${multiCandidateId}/approval-decisions`),
    200,
  )).toEqual([]);

  const rejectionBase = await createOfferReadyForReview(requestAs, 'Approval rejection response');
  const rejectionCandidate = await createFeedbackCandidate(requestAs, rejectionBase);
  const rejectionPromoted = await promoteCandidate(requestAs, rejectionCandidate);
  const rejectionGoverned = await evaluateAndAcknowledge(requestAs, rejectionPromoted);
  await switchActor(actors.approver);
  await page.goto(`/offers/${rejectionBase.offer.id}/governance`);
  await expect(page.getByRole('button', { name: 'Reject revision' })).toBeDisabled();
  await page.getByLabel('Decision reason').fill('Pricing evidence requires another review cycle.');
  await page.getByRole('button', { name: 'Reject revision' }).click();
  await expect(page.getByText('REJECTED', { exact: true }).first()).toBeVisible();
  const rejectedOffer = await expectJson<OfferRecord>(
    await requestAs(actors.approver).get(`/api/v1/offers/${rejectionBase.offer.id}`),
    200,
  );
  expect(rejectedOffer.state).toBe('CHANGES_REQUESTED');
  expect(rejectionGoverned.gateAttempt.id).toBeTruthy();
});

test('Partial export failure retains real assets and retry creates a new attempt', async ({
  page,
  request,
  requestAs,
  asActor,
}, testInfo) => {
  test.setTimeout(120_000);
  recordEvidence(testInfo, [
    'PW-FR-053',
    'PW-FR-054',
    'PW-FR-055',
    'PW-US3-AS8',
    'PW-US3-AS9',
    'PW-TR-11-F',
  ]);
  await resetPlatform(request);
  const review = await createOfferReadyForReview(requestAs, 'Partial export response');
  const promoted = await promoteCandidate(requestAs, await createFeedbackCandidate(requestAs, review));
  const governed = await evaluateAndAcknowledge(requestAs, promoted);
  const approved = await approveRevision(requestAs, governed);
  const fault = await request.post('/api/test-support/faults', {
    data: { operation: 'RENDER_XLSX', times: 1, code: 'XLSX_RENDER_FAILED' },
  });
  expect(fault.status()).toBe(204);
  await asActor(actors.approver);
  await page.goto(`/offers/${review.offer.id}/exports`);
  await page.getByRole('button', { name: 'Start final export' }).click();
  const failedAttempt = page.getByRole('article').first();
  await expect(failedAttempt.getByText('FAILED', { exact: true }).first()).toBeVisible();
  await expect(failedAttempt.getByText('AVAILABLE', { exact: true })).toBeVisible();
  await expect(
    failedAttempt.getByText('Controlled fault XLSX_RENDER_FAILED at RENDER_XLSX', { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download XLSX' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Download TRACEABILITY_MANIFEST' })).toHaveCount(0);

  const approver = requestAs(actors.approver);
  const firstHistory = await expectJson<AttemptRecord[]>(
    await approver.get(`/api/v1/revisions/${promoted.candidate.id}/export-attempts`),
    200,
  );
  expect(firstHistory).toHaveLength(1);
  const failedSnapshot = JSON.stringify(firstHistory[0]);
  await page.getByRole('button', { name: 'Start final export' }).click();
  await expect(page.getByText('SUCCEEDED', { exact: true })).toBeVisible();
  const history = await expectJson<AttemptRecord[]>(
    await approver.get(`/api/v1/revisions/${promoted.candidate.id}/export-attempts`),
    200,
  );
  expect(history).toHaveLength(2);
  const retained = history.find((attempt) => attempt.id === firstHistory[0].id);
  const retry = history.find((attempt) => attempt.id !== firstHistory[0].id);
  expect(JSON.stringify(retained)).toBe(failedSnapshot);
  expect(retry?.status).toBe('SUCCEEDED');
  expect(retry?.assets).toHaveLength(3);
  expect(approved.approval.id).toBeTruthy();
});
