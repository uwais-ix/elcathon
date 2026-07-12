import { recordEvidence } from '../fixtures/evidence';
import { actors } from '../fixtures/actors';
import { expect, test } from '../fixtures/test';
import {
  commandHeaders,
  createFeedbackCandidate,
  createOfferReadyForReview,
  expectJson,
  resetPlatform,
  waitForAttempt,
  type AttemptRecord,
  type CandidateOffer,
  type OfferRecord,
  type ReviewOffer,
} from '../fixtures/workflow';

interface RevisionComparisonRecord {
  contentChanges: Array<Record<string, unknown>>;
  citationChanges: Array<Record<string, unknown>>;
  unsupportedDelta: number;
  gateImpactChanges: Array<Record<string, unknown>>;
}

function generationConfiguration(attempt: AttemptRecord): Record<string, unknown> {
  return {
    generationPolicyVersionId: attempt.generationPolicyVersionId,
    promptVersionId: attempt.promptVersionId,
    skillVersionId: attempt.skillVersionId,
    replayPackageVersionId: attempt.replayPackageVersionId,
    mode: attempt.mode,
  };
}

test('Reviewer feedback creates comparable immutable candidates and explicit decisions', async ({
  page,
  request,
  requestAs,
  asActor,
}, testInfo) => {
  test.setTimeout(90_000);
  recordEvidence(testInfo, [
    'PW-FR-031',
    'PW-FR-032',
    'PW-FR-033',
    'PW-FR-034',
    'PW-FR-035',
    'PW-FR-036',
    'PW-FR-037',
    'PW-FR-038',
    'PW-FR-040',
    'PW-US2-AS1',
    'PW-US2-AS2',
    'PW-US2-AS3',
    'PW-US2-AS4',
    'PW-US2-AS5',
    'PW-US2-AS6',
    'PW-US2-AS9',
    'PW-RT-06-S',
    'PW-TR-05-S',
    'PW-TR-06-S',
    'PW-RJ-REVIEWER-001',
  ]);
  await resetPlatform(request);
  const review = await createOfferReadyForReview(requestAs, 'Feedback target response');
  const cleanControl = await createOfferReadyForReview(requestAs, 'Unrelated control response');
  const reviewer = requestAs(actors.reviewer);
  const author = requestAs(actors.author);
  const replacementAccepted = await expectJson<ReviewOffer['source'] & AttemptRecord>(
    await author.post(`/api/v1/offers/${review.offer.id}/source-versions`, {
      headers: commandHeaders('comparison-source-replacement'),
      multipart: {
        inputDefinitionKey: 'requirements',
        sourceResourceId: review.source.sourceResourceId,
        logicalName: 'comparison-requirements.txt',
        file: {
          name: 'comparison-requirements.txt',
          mimeType: 'text/plain',
          buffer: Buffer.from(
            'Critical incidents require a response within four hours.\n' +
            'UNSUPPORTED_CLAIM: Guarantee a gold certification without supporting evidence.\n',
          ),
        },
      },
    }),
    202,
  );
  const replacement = await waitForAttempt<ReviewOffer['source'] & AttemptRecord>(
    author,
    `/api/v1/source-versions/${replacementAccepted.id}`,
  );
  expect(replacement.status).toBe('SUCCEEDED');
  await asActor(actors.reviewer);

  await page.goto(`/offers/${review.offer.id}/workspace`);
  await expect(page.getByRole('heading', { name: 'Request an AI revision' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Generate revision' })).toHaveCount(0);
  await page.getByRole('radio', { name: 'Replay' }).check();
  await page.getByLabel('Category').selectOption('ACCURACY');
  await page.getByLabel('Severity').selectOption('HIGH');
  await page.getByLabel('Content unit').selectOption({ label: 'executive_summary' });
  await page.getByLabel('Requested change').fill('Separate the unsupported certification claim for review.');
  await page.getByLabel('Expected outcome').fill(
    'The candidate exposes the unsupported claim and its blocking gate impact.',
  );
  await page.getByRole('button', { name: 'Submit feedback and regenerate' }).click();

  const candidateLink = page.getByRole('link', { name: 'Compare candidate' }).first();
  await expect(candidateLink).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open revision' })).toHaveAttribute(
    'href',
    new RegExp(`${review.revision.id}$`),
  );
  const baseAfterGeneration = await expectJson<ReviewOffer['revision']>(
    await reviewer.get(`/api/v1/revisions/${review.revision.id}`),
    200,
  );
  expect(baseAfterGeneration.contentHash).toBe(review.revision.contentHash);

  await candidateLink.click();
  await expect(page.getByRole('heading', { name: 'Compare revisions' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Content changes' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Citation changes' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Support changes' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Gate impact changes' })).toBeVisible();
  const comparisonUrl = new URL(page.url());
  const candidateId = comparisonUrl.pathname.split('/').at(-1)!;
  const candidateBeforePromotion = await expectJson<CandidateOffer['candidate']>(
    await reviewer.get(`/api/v1/revisions/${candidateId}`),
    200,
  );
  expect(candidateBeforePromotion.parentRevisionId).toBe(review.revision.id);
  expect(candidateBeforePromotion.contentHash).not.toBe(review.revision.contentHash);
  const comparison = await expectJson<RevisionComparisonRecord>(
    await reviewer.get(
      `/api/v1/revision-comparisons?baseRevisionId=${review.revision.id}&candidateRevisionId=${candidateId}`,
    ),
    200,
  );
  expect(comparison.contentChanges.length).toBeGreaterThan(0);
  expect(comparison.citationChanges.length).toBeGreaterThan(0);
  expect.soft(comparison.unsupportedDelta, 'comparison must expose an unsupported-unit delta').not.toBe(0);
  expect.soft(comparison.gateImpactChanges.length, 'comparison must expose projected gate changes').toBeGreaterThan(0);
  const contentChanges = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Content changes' }) });
  const citationChanges = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Citation changes' }) });
  const supportChanges = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Support changes' }) });
  const gateChanges = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Gate impact changes' }) });
  await expect(contentChanges.getByRole('table')).toBeVisible();
  await expect(citationChanges.getByRole('table')).toBeVisible();
  await expect.soft(supportChanges).toContainText('+1');
  await expect.soft(gateChanges.getByRole('table')).toBeVisible();
  await expect(page.locator('pre')).toHaveCount(0);

  await page.getByLabel('Decision reason').fill('The grounded candidate resolves the review request.');
  await page.getByRole('button', { name: 'Promote candidate' }).click();
  await expect(page.getByRole('heading', { name: 'Offer workspace' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open revision' })).toHaveAttribute(
    'href',
    new RegExp(`${candidateId}$`),
  );
  await expect(page.getByText(/GENERATION.*SUPERSEDED/)).toBeVisible();

  const feedback = await expectJson<Array<Record<string, unknown>>>(
    await reviewer.get(`/api/v1/revisions/${review.revision.id}/feedback`),
    200,
  );
  expect(feedback).toHaveLength(1);
  expect(feedback[0]).toMatchObject({
    revisionId: review.revision.id,
    category: 'ACCURACY',
    severity: 'HIGH',
    requestedChange: 'Separate the unsupported certification claim for review.',
    expectedOutcome: 'The candidate exposes the unsupported claim and its blocking gate impact.',
  });
  const attempts = await expectJson<AttemptRecord[]>(
    await reviewer.get(`/api/v1/offers/${review.offer.id}/generation-attempts`),
    200,
  );
  const candidateAttempt = attempts.find((attempt) => attempt.resultingRevisionId === candidateId);
  expect(candidateAttempt).toMatchObject({ baseRevisionId: review.revision.id, mode: 'REPLAY', status: 'SUCCEEDED' });

  const unrelatedAfterFeedback = await createOfferReadyForReview(requestAs, 'Unrelated control response');
  expect(unrelatedAfterFeedback.source.sha256).toBe(cleanControl.source.sha256);
  expect(unrelatedAfterFeedback.attempt.outputHash).toBe(cleanControl.attempt.outputHash);
  expect(generationConfiguration(unrelatedAfterFeedback.attempt)).toEqual(
    generationConfiguration(cleanControl.attempt),
  );
  expect(unrelatedAfterFeedback.revision.contentHash).toBe(cleanControl.revision.contentHash);
  expect(unrelatedAfterFeedback.revision.normalizedContent).toEqual(cleanControl.revision.normalizedContent);

  const activeOffer = await expectJson<OfferRecord>(await reviewer.get(`/api/v1/offers/${review.offer.id}`), 200);
  const activeRevision = await expectJson<ReviewOffer['revision']>(
    await reviewer.get(`/api/v1/revisions/${activeOffer.activeRevisionId}`),
    200,
  );
  const nextBase: ReviewOffer = { ...review, offer: activeOffer, revision: activeRevision };
  const rejectable = await createFeedbackCandidate(requestAs, nextBase);
  await page.goto(
    `/offers/${review.offer.id}/compare/${activeRevision.id}/${rejectable.candidate.id}`,
  );
  await page.getByLabel('Decision reason').fill('The second candidate adds no material value.');
  await page.getByRole('button', { name: 'Reject candidate' }).click();
  await expect(page.getByText(/FEEDBACK.*REJECTED/)).toBeVisible();
  const retainedRejected = await expectJson<CandidateOffer['candidate']>(
    await reviewer.get(`/api/v1/revisions/${rejectable.candidate.id}`),
    200,
  );
  expect((retainedRejected as Record<string, unknown>).status).toBe('REJECTED');
});

test('Failed feedback regeneration and stale candidates preserve the active base', async ({
  page,
  request,
  requestAs,
  asActor,
}, testInfo) => {
  test.setTimeout(90_000);
  recordEvidence(testInfo, [
    'PW-FR-039',
    'PW-US2-AS7',
    'PW-US2-AS8',
    'PW-TR-05-F',
    'PW-TR-06-F',
  ]);
  await resetPlatform(request);
  const review = await createOfferReadyForReview(requestAs, 'Stale candidate response');
  const reviewer = requestAs(actors.reviewer);
  await asActor(actors.reviewer);

  const fault = await request.post('/api/test-support/faults', {
    data: { operation: 'REPLAY_AI', times: 1, code: 'FEEDBACK_ADAPTER_FAILED' },
  });
  expect(fault.status()).toBe(204);
  await page.goto(`/offers/${review.offer.id}/workspace`);
  await page.getByRole('radio', { name: 'Replay' }).check();
  await page.getByLabel('Requested change').fill('Add an unavailable certification claim.');
  await page.getByLabel('Expected outcome').fill('A candidate is attempted but the base remains usable.');
  await page.getByRole('button', { name: 'Submit feedback and regenerate' }).click();
  await expect(page.getByText('FAILED', { exact: true })).toBeVisible();
  await expect(page.getByText(/FEEDBACK_ADAPTER_FAILED|controlled failure/i)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open revision' })).toHaveAttribute(
    'href',
    new RegExp(`${review.revision.id}$`),
  );
  const failedFeedback = await expectJson<Array<{ id: string }>>(
    await reviewer.get(`/api/v1/revisions/${review.revision.id}/feedback`),
    200,
  );
  expect(failedFeedback).toHaveLength(1);

  const candidateA = await createFeedbackCandidate(requestAs, review);
  const candidateB = await createFeedbackCandidate(requestAs, review);
  const promoteA = await reviewer.post(`/api/v1/revisions/${candidateA.candidate.id}/decisions`, {
    headers: commandHeaders('promote-a'),
    data: {
      outcome: 'PROMOTED',
      reason: 'Candidate A wins the concurrent review.',
      expectedActiveRevisionId: review.revision.id,
    },
  });
  expect(promoteA.status()).toBe(201);

  await page.goto(
    `/offers/${review.offer.id}/compare/${review.revision.id}/${candidateB.candidate.id}`,
  );
  await expect(page.locator('p.notice.warning').filter({ hasText: 'This candidate is stale' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Promote candidate' })).toBeDisabled();
  const stalePromotion = await reviewer.post(`/api/v1/revisions/${candidateB.candidate.id}/decisions`, {
    headers: commandHeaders('promote-stale'),
    data: {
      outcome: 'PROMOTED',
      reason: 'This stale decision must be rejected.',
      expectedActiveRevisionId: review.revision.id,
    },
  });
  expect(stalePromotion.status()).toBe(409);
  const active = await expectJson<OfferRecord>(await reviewer.get(`/api/v1/offers/${review.offer.id}`), 200);
  expect(active.activeRevisionId).toBe(candidateA.candidate.id);
});
