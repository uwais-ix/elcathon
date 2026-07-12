import { recordEvidence } from '../fixtures/evidence';
import { actors } from '../fixtures/actors';
import { expect, test } from '../fixtures/test';
import {
  commandHeaders,
  createFeedbackCandidate,
  createOfferWithProcessedSource,
  expectJson,
  promoteCandidate,
  resetPlatform,
  waitForAttempt,
  type AttemptRecord,
  type OfferRecord,
  type ReviewOffer,
} from '../fixtures/workflow';

const streamVersionId = '10000000-0000-0000-0000-000000000001';

interface RevisionRecord {
  id: string;
  contentHash: string;
  normalizedContent: Record<string, unknown>;
  contentUnits: Array<{
    id: string;
    stableKey: string;
    citations: Array<{
      id: string;
      sourceVersionId: string;
      sourceChunkId: string;
      sourceSha256: string;
      locator: Record<string, unknown>;
      excerpt: string;
    }>;
  }>;
}

interface GateAttemptRecord extends AttemptRecord {
  results: Array<{ id: string; severity: string; outcome: string }>;
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, entry]) => [key, canonicalize(entry)]),
    );
  }
  return value;
}

function fingerprint(value: unknown): string {
  return JSON.stringify(canonicalize(value));
}

function traceIdFingerprint(revision: RevisionRecord): string {
  return fingerprint(revision.contentUnits.map((unit) => ({
    stableKey: unit.stableKey,
    contentUnitId: unit.id,
    citationIds: unit.citations.map((citation) => citation.id),
  })));
}

function retrievalFingerprint(revision: RevisionRecord): string {
  return fingerprint(revision.contentUnits.flatMap((unit) => unit.citations.map((citation) => ({
    stableKey: unit.stableKey,
    sourceVersionId: citation.sourceVersionId,
    sourceChunkId: citation.sourceChunkId,
    sourceSha256: citation.sourceSha256,
    locator: citation.locator,
    excerpt: citation.excerpt,
  }))));
}

function configurationFingerprint(attempt: AttemptRecord): string {
  return fingerprint({
    generationPolicyVersionId: attempt.generationPolicyVersionId,
    promptVersionId: attempt.promptVersionId,
    skillVersionId: attempt.skillVersionId,
    replayPackageVersionId: attempt.replayPackageVersionId,
  });
}

function retrievalSnapshotFingerprint(attempt: AttemptRecord): string {
  expect(attempt.retrievalSnapshot).toBeTruthy();
  return fingerprint({
    queryHash: attempt.retrievalSnapshot!.queryHash,
    inputHash: attempt.retrievalSnapshot!.inputHash,
    snapshotHash: attempt.retrievalSnapshot!.snapshotHash,
    embeddingModelKey: attempt.retrievalSnapshot!.embeddingModelKey,
    sourceVersionIds: attempt.retrievalSnapshot!.sourceVersionIds,
    configuration: attempt.retrievalSnapshot!.configuration,
    items: attempt.retrievalSnapshot!.items.map(({ id: _itemId, ...evidence }) => evidence),
  });
}

test('REPLAY is explicit, persisted before work, resumable, and deterministic for 100 executions', async ({
  page,
  request,
  requestAs,
  asActor,
}, testInfo) => {
  test.setTimeout(180_000);
  recordEvidence(testInfo, [
    'PW-FR-014',
    'PW-FR-016',
    'PW-FR-021',
    'PW-US5-AS1',
    'PW-US5-AS4',
    'PW-TR-03-S',
    'PW-TR-04-S',
  ]);
  await resetPlatform(request);
  expect((await request.put('/api/test-support/clock', {
    data: { instant: '2026-07-10T12:00:00.123456789Z' },
  })).status()).toBe(200);
  const sourceWithFifteenChunks = (title: string, prefix: string) => ({
    name: `${prefix}.txt`,
    mimeType: 'text/plain',
    buffer: Buffer.from([title, ...Array.from({ length: 14 }, (_, index) =>
      `${prefix} requirement ${index + 1} with isolated evidence tokens.`)].join('\n')),
  });
  const unrelated = await createOfferWithProcessedSource(requestAs, 'Replay determinism response',
    sourceWithFifteenChunks('Replay determinism response', 'unrelated'));
  const ready = await createOfferWithProcessedSource(requestAs, 'Replay determinism response',
    sourceWithFifteenChunks('Replay determinism response', 'target'));
  const author = requestAs(actors.author);
  await asActor(actors.author);
  await page.goto(`/offers/${ready.offer.id}/workspace`);

  const generate = page.getByRole('button', { name: 'Generate revision' });
  await expect(page.getByRole('radio', { name: 'Replay' })).not.toBeChecked();
  await expect(page.getByRole('radio', { name: 'Live' })).not.toBeChecked();
  await expect(generate).toBeDisabled();
  const missingMode = await author.post(`/api/v1/offers/${ready.offer.id}/generation-attempts`, {
    headers: commandHeaders('missing-mode'),
    data: {},
  });
  expect(missingMode.status()).toBe(422);
  await expect(expectJson<unknown>(missingMode, 422)).resolves.toBeTruthy();
  const barrier = await request.put('/api/test-support/barriers/REPLAY_AI');
  expect(barrier.status()).toBe(204);

  await page.getByRole('radio', { name: 'Replay' }).check();
  const generationRequestPromise = page.waitForRequest((candidate) =>
    candidate.method() === 'POST' &&
    new URL(candidate.url()).pathname === `/api/v1/offers/${ready.offer.id}/generation-attempts`,
  );
  await generate.click();
  const generationRequest = await generationRequestPromise;
  const idempotencyKey = generationRequest.headers()['idempotency-key'];
  expect(idempotencyKey).toBeTruthy();
  const generationPayload = generationRequest.postDataJSON() as Record<string, unknown>;
  await expect(page.getByRole('heading', { name: 'Generation attempts' })).toBeVisible();
  await expect(page.getByText(/PENDING|RUNNING/, { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByText(/PENDING|RUNNING/, { exact: true })).toBeVisible();
  const blockedAttempts = await expectJson<AttemptRecord[]>(
    await author.get(`/api/v1/offers/${ready.offer.id}/generation-attempts`),
    200,
  );
  expect(blockedAttempts).toHaveLength(1);
  expect(['PENDING', 'RUNNING']).toContain(blockedAttempts[0].status);
  const duplicate = await expectJson<AttemptRecord>(
    await author.post(`/api/v1/offers/${ready.offer.id}/generation-attempts`, {
      headers: { 'Idempotency-Key': idempotencyKey! },
      data: generationPayload,
    }),
    202,
  );
  expect(duplicate.id).toBe(blockedAttempts[0].id);
  expect(await expectJson<AttemptRecord[]>(
    await author.get(`/api/v1/offers/${ready.offer.id}/generation-attempts`),
    200,
  )).toHaveLength(1);
  expect((await expectJson<Record<string, number>>(
    await request.get('/api/test-support/counters'),
    200,
  )).REPLAY_AI).toBe(1);

  const released = await request.post('/api/test-support/barriers/REPLAY_AI/release');
  expect(released.status()).toBe(204);
  const first = await waitForAttempt<AttemptRecord>(
    author,
    `/api/v1/generation-attempts/${blockedAttempts[0].id}`,
  );
  expect(first.status).toBe('SUCCEEDED');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Active web offer' })).toBeVisible();
  await expect(page.locator('details').filter({ hasText: 'REPLAY' }).filter({ hasText: 'SUCCEEDED' }).first())
    .toBeVisible();

  const outputHashes = new Set<string>();
  const inputHashes = new Set<string>();
  const normalizedOutputs = new Set<string>();
  const traceIds = new Set<string>();
  const retrievalInputs = new Set<string>();
  const retrievalSnapshots = new Set<string>();
  const retrievalSnapshotIds = new Set<string>();
  const configurations = new Set<string>();
  outputHashes.add(String(first.outputHash));
  inputHashes.add(String(first.inputHash));
  const firstRevision = await expectJson<RevisionRecord>(
    await author.get(`/api/v1/revisions/${first.resultingRevisionId}`),
    200,
  );
  expect(await expectJson<Record<string, boolean>>(
    await request.post(`/api/test-support/retrieval-invariants/${first.id}`),
    200,
  )).toEqual({
    missingSnapshotRejected: true,
    snapshotMutationRejected: true,
    snapshotProjectionMutationRejected: true,
  });
  expect(first.retrievalSnapshot?.items).toHaveLength(12);
  expect(first.retrievalSnapshot?.createdAt).toBe('2026-07-10T12:00:00.123456Z');
  expect(first.retrievalSnapshot?.sourceVersionIds).toEqual([ready.source.id]);
  expect(first.retrievalSnapshot?.configuration.searchMode).toBe('EXACT_SOURCE_SCOPE');
  expect(first.retrievalSnapshot?.items.every((item) => item.sourceVersionId === ready.source.id)).toBe(true);
  expect(first.retrievalSnapshot?.items.every((item) => item.sourceVersionId !== unrelated.source.id)).toBe(true);
  expect(first.retrievalSnapshot?.items[0].text).toBe('Replay determinism response');
  expect(first.retrievalSnapshot?.items[0].id).not.toBe(first.retrievalSnapshot?.items[0].sourceChunkId);
  normalizedOutputs.add(fingerprint(firstRevision.normalizedContent));
  traceIds.add(traceIdFingerprint(firstRevision));
  retrievalInputs.add(retrievalFingerprint(firstRevision));
  retrievalSnapshots.add(retrievalSnapshotFingerprint(first));
  retrievalSnapshotIds.add(String(first.retrievalSnapshotId));
  configurations.add(configurationFingerprint(first));
  for (let iteration = 1; iteration < 100; iteration += 1) {
    const accepted = await expectJson<AttemptRecord>(
      await author.post(`/api/v1/offers/${ready.offer.id}/generation-attempts`, {
        headers: commandHeaders(`replay-${iteration}`),
        data: { mode: 'REPLAY' },
      }),
      202,
    );
    const terminal = await waitForAttempt<AttemptRecord>(
      author,
      `/api/v1/generation-attempts/${accepted.id}`,
    );
    expect(terminal.status).toBe('SUCCEEDED');
    outputHashes.add(String(terminal.outputHash));
    inputHashes.add(String(terminal.inputHash));
    configurations.add(configurationFingerprint(terminal));
    retrievalSnapshots.add(retrievalSnapshotFingerprint(terminal));
    retrievalSnapshotIds.add(String(terminal.retrievalSnapshotId));
    const revision = await expectJson<RevisionRecord>(
      await author.get(`/api/v1/revisions/${terminal.resultingRevisionId}`),
      200,
    );
    expect(revision.contentHash).toBe(terminal.outputHash);
    normalizedOutputs.add(fingerprint(revision.normalizedContent));
    traceIds.add(traceIdFingerprint(revision));
    retrievalInputs.add(retrievalFingerprint(revision));
  }
  expect(outputHashes.size).toBe(1);
  expect(inputHashes.size).toBe(1);
  expect(normalizedOutputs.size).toBe(1);
  expect(configurations.size).toBe(1);
  expect(retrievalInputs.size).toBe(1);
  expect(retrievalSnapshots.size).toBe(1);
  expect(retrievalSnapshotIds.size).toBe(100);
  expect(traceIds.size).toBe(1);
  const attempts = await expectJson<AttemptRecord[]>(
    await author.get(`/api/v1/offers/${ready.offer.id}/generation-attempts`),
    200,
  );
  expect(attempts).toHaveLength(100);
  const counters = await expectJson<Record<string, number>>(await request.get('/api/test-support/counters'), 200);
  expect(counters.REPLAY_AI).toBe(100);
  expect(counters.LIVE_AI ?? 0).toBe(0);
  const state = await expectJson<{
    persistence: {
      database: string;
      pgvectorEnabled: boolean;
      sourceChunks: number;
      retrievalSnapshots: number;
      retrievalItems: number;
      embeddingModelKey: string;
    };
  }>(await request.get('/api/test-support/state'), 200);
  expect(state.persistence).toMatchObject({
    database: 'PostgreSQL',
    pgvectorEnabled: true,
    sourceChunks: 30,
    retrievalSnapshots: 100,
    retrievalItems: 1200,
    embeddingModelKey: 'elcathon-hash-embedding-v1',
  });

  const concurrent = await createOfferWithProcessedSource(requestAs, 'Concurrent generation response');
  expect((await request.put('/api/test-support/barriers/REPLAY_AI')).status()).toBe(204);
  const concurrentResponses = await Promise.all([
    author.post(`/api/v1/offers/${concurrent.offer.id}/generation-attempts`, {
      headers: commandHeaders('concurrent-generation-a'),
      data: { mode: 'REPLAY' },
    }),
    author.post(`/api/v1/offers/${concurrent.offer.id}/generation-attempts`, {
      headers: commandHeaders('concurrent-generation-b'),
      data: { mode: 'REPLAY' },
    }),
  ]);
  expect(concurrentResponses.map((response) => response.status()).sort()).toEqual([202, 409]);
  const acceptedResponse = concurrentResponses.find((response) => response.status() === 202)!;
  const rejectedResponse = concurrentResponses.find((response) => response.status() === 409)!;
  const acceptedConcurrent = await expectJson<AttemptRecord>(acceptedResponse, 202);
  expect((await expectJson<{ code: string }>(rejectedResponse, 409)).code).toBe('GENERATION_NOT_ALLOWED');
  expect(await expectJson<AttemptRecord[]>(
    await author.get(`/api/v1/offers/${concurrent.offer.id}/generation-attempts`),
    200,
  )).toHaveLength(1);
  expect(await expectJson<RevisionRecord[]>(
    await author.get(`/api/v1/offers/${concurrent.offer.id}/revisions`),
    200,
  )).toHaveLength(0);
  expect((await request.post('/api/test-support/barriers/REPLAY_AI/release')).status()).toBe(204);
  expect((await waitForAttempt<AttemptRecord>(
    author,
    `/api/v1/generation-attempts/${acceptedConcurrent.id}`,
  )).status).toBe('SUCCEEDED');
  expect(await expectJson<AttemptRecord[]>(
    await author.get(`/api/v1/offers/${concurrent.offer.id}/generation-attempts`),
    200,
  )).toHaveLength(1);
  expect(await expectJson<RevisionRecord[]>(
    await author.get(`/api/v1/offers/${concurrent.offer.id}/revisions`),
    200,
  )).toHaveLength(1);
  expect((await expectJson<Record<string, number>>(
    await request.get('/api/test-support/counters'),
    200,
  )).REPLAY_AI).toBe(101);

  const sameKey = await createOfferWithProcessedSource(requestAs, 'Same-key idempotency response');
  expect((await request.put('/api/test-support/barriers/REPLAY_AI')).status()).toBe(204);
  const sameKeyHeaders = commandHeaders('concurrent-generation-same-key');
  const sameKeyResponses = await Promise.all([
    author.post(`/api/v1/offers/${sameKey.offer.id}/generation-attempts`, {
      headers: sameKeyHeaders,
      data: { mode: 'REPLAY' },
    }),
    author.post(`/api/v1/offers/${sameKey.offer.id}/generation-attempts`, {
      headers: sameKeyHeaders,
      data: { mode: 'REPLAY' },
    }),
  ]);
  expect(sameKeyResponses.map((response) => response.status())).toEqual([202, 202]);
  const sameKeyAttempts = await Promise.all(sameKeyResponses.map((response) =>
    expectJson<AttemptRecord>(response, 202)));
  expect(new Set(sameKeyAttempts.map((attempt) => attempt.id)).size).toBe(1);
  expect(await expectJson<AttemptRecord[]>(
    await author.get(`/api/v1/offers/${sameKey.offer.id}/generation-attempts`),
    200,
  )).toHaveLength(1);
  expect((await request.post('/api/test-support/barriers/REPLAY_AI/release')).status()).toBe(204);
  expect((await waitForAttempt<AttemptRecord>(
    author,
    `/api/v1/generation-attempts/${sameKeyAttempts[0].id}`,
  )).status).toBe('SUCCEEDED');
  expect(await expectJson<RevisionRecord[]>(
    await author.get(`/api/v1/offers/${sameKey.offer.id}/revisions`),
    200,
  )).toHaveLength(1);
  expect((await expectJson<Record<string, number>>(
    await request.get('/api/test-support/counters'),
    200,
  )).REPLAY_AI).toBe(102);
});

test('Persisted source, generation, gate, and export commands resume without duplicate work', async ({
  page,
  request,
  requestAs,
  asActor,
  switchActor,
}, testInfo) => {
  test.setTimeout(180_000);
  recordEvidence(testInfo, ['PW-FR-064', 'PW-FR-065']);
  await resetPlatform(request);
  const author = requestAs(actors.author);
  const reviewer = requestAs(actors.reviewer);
  const approver = requestAs(actors.approver);
  const offer = await expectJson<OfferRecord>(
    await author.post('/api/v1/offers', {
      headers: commandHeaders('resume-offer'),
      data: { streamVersionId, title: 'Persisted operation response' },
    }),
    201,
  );

  expect((await request.put('/api/test-support/barriers/SOURCE_STORE')).status()).toBe(204);
  const sourceHeaders = { 'Idempotency-Key': 'resume-source-command' };
  const sourceMultipart = {
    inputDefinitionKey: 'requirements',
    logicalName: 'resume-requirements.txt',
    file: {
      name: 'resume-requirements.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Critical incidents require a response within four hours.'),
    },
  };
  const sourceAccepted = await expectJson<ReviewOffer['source'] & AttemptRecord>(
    await author.post(`/api/v1/offers/${offer.id}/source-versions`, {
      headers: sourceHeaders,
      multipart: sourceMultipart,
    }),
    202,
  );
  await expect.poll(async () => (await expectJson<Record<string, number>>(
    await request.get('/api/test-support/counters'),
    200,
  )).SOURCE_STORE ?? 0).toBe(1);
  await asActor(actors.author);
  await page.goto(`/offers/${offer.id}/sources`);
  await expect(page.getByText('PROCESSING', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('PROCESSING', { exact: true })).toBeVisible();
  const duplicateSource = await expectJson<ReviewOffer['source']>(
    await author.post(`/api/v1/offers/${offer.id}/source-versions`, {
      headers: sourceHeaders,
      multipart: sourceMultipart,
    }),
    202,
  );
  expect(duplicateSource.id).toBe(sourceAccepted.id);
  expect(await expectJson<ReviewOffer['source'][]>(
    await author.get(`/api/v1/offers/${offer.id}/source-versions`),
    200,
  )).toHaveLength(1);
  expect((await request.post('/api/test-support/barriers/SOURCE_STORE/release')).status()).toBe(204);
  const source = await waitForAttempt<ReviewOffer['source'] & AttemptRecord>(
    author,
    `/api/v1/source-versions/${sourceAccepted.id}`,
  );
  expect(source.status).toBe('SUCCEEDED');
  await page.reload();
  await expect(page.getByText('SUCCEEDED', { exact: true })).toBeVisible();

  expect((await request.put('/api/test-support/barriers/REPLAY_AI')).status()).toBe(204);
  const generationHeaders = { 'Idempotency-Key': 'resume-generation-command' };
  const generationPayload = { mode: 'REPLAY' };
  const generationAccepted = await expectJson<AttemptRecord>(
    await author.post(`/api/v1/offers/${offer.id}/generation-attempts`, {
      headers: generationHeaders,
      data: generationPayload,
    }),
    202,
  );
  await expect.poll(async () => (await expectJson<Record<string, number>>(
    await request.get('/api/test-support/counters'),
    200,
  )).REPLAY_AI ?? 0).toBe(1);
  await page.goto(`/offers/${offer.id}/workspace`);
  await expect(page.getByText('RUNNING', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('RUNNING', { exact: true })).toBeVisible();
  const duplicateGeneration = await expectJson<AttemptRecord>(
    await author.post(`/api/v1/offers/${offer.id}/generation-attempts`, {
      headers: generationHeaders,
      data: generationPayload,
    }),
    202,
  );
  expect(duplicateGeneration.id).toBe(generationAccepted.id);
  expect(await expectJson<AttemptRecord[]>(
    await author.get(`/api/v1/offers/${offer.id}/generation-attempts`),
    200,
  )).toHaveLength(1);
  expect((await request.post('/api/test-support/barriers/REPLAY_AI/release')).status()).toBe(204);
  const generation = await waitForAttempt<AttemptRecord>(
    author,
    `/api/v1/generation-attempts/${generationAccepted.id}`,
  );
  expect(generation.status).toBe('SUCCEEDED');
  const generatedOffer = await expectJson<OfferRecord>(await author.get(`/api/v1/offers/${offer.id}`), 200);
  const revision = await expectJson<ReviewOffer['revision']>(
    await author.get(`/api/v1/revisions/${generation.resultingRevisionId}`),
    200,
  );
  const review: ReviewOffer = { offer: generatedOffer, source, attempt: generation, revision };
  const promoted = await promoteCandidate(requestAs, await createFeedbackCandidate(requestAs, review));

  expect((await request.put('/api/test-support/barriers/GATE_EVALUATION')).status()).toBe(204);
  const gateHeaders = { 'Idempotency-Key': 'resume-gate-command' };
  const gateAccepted = await expectJson<GateAttemptRecord>(
    await reviewer.post(`/api/v1/revisions/${promoted.candidate.id}/gate-evaluations`, {
      headers: gateHeaders,
    }),
    202,
  );
  await expect.poll(async () => (await expectJson<Record<string, number>>(
    await request.get('/api/test-support/counters'),
    200,
  )).GATE_EVALUATION ?? 0).toBe(1);
  await switchActor(actors.reviewer);
  await page.goto(`/offers/${offer.id}/governance`);
  await expect(page.getByText('RUNNING', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('RUNNING', { exact: true })).toBeVisible();
  const duplicateGate = await expectJson<GateAttemptRecord>(
    await reviewer.post(`/api/v1/revisions/${promoted.candidate.id}/gate-evaluations`, {
      headers: gateHeaders,
    }),
    202,
  );
  expect(duplicateGate.id).toBe(gateAccepted.id);
  expect(await expectJson<GateAttemptRecord[]>(
    await reviewer.get(`/api/v1/revisions/${promoted.candidate.id}/gate-evaluations`),
    200,
  )).toHaveLength(1);
  expect((await request.post('/api/test-support/barriers/GATE_EVALUATION/release')).status()).toBe(204);
  const gate = await waitForAttempt<GateAttemptRecord>(
    reviewer,
    `/api/v1/gate-evaluation-attempts/${gateAccepted.id}`,
  );
  expect(gate.status).toBe('SUCCEEDED');
  const warning = gate.results.find((result) => result.severity === 'ADVISORY' && result.outcome === 'WARNING');
  expect(warning).toBeTruthy();
  await expectJson<unknown>(
    await reviewer.post(`/api/v1/gate-results/${warning!.id}/acknowledgements`, {
      headers: commandHeaders('resume-gate-acknowledgement'),
      data: { reason: 'Persisted gate evidence was reviewed after reload.' },
    }),
    201,
  );
  const approval = await expectJson<{ id: string }>(
    await approver.post(`/api/v1/revisions/${promoted.candidate.id}/approval-decisions`, {
      headers: commandHeaders('resume-approval'),
      data: {
        outcome: 'APPROVED',
        reason: 'The resumed gate attempt remains valid for this revision.',
        gateEvaluationAttemptId: gate.id,
        expectedActiveRevisionId: promoted.candidate.id,
      },
    }),
    201,
  );

  expect((await request.put('/api/test-support/barriers/RENDER_DOCX')).status()).toBe(204);
  const exportHeaders = { 'Idempotency-Key': 'resume-export-command' };
  const exportPayload = {
    approvalDecisionId: approval.id,
    expectedActiveRevisionId: promoted.candidate.id,
  };
  const exportAccepted = await expectJson<AttemptRecord>(
    await approver.post(`/api/v1/revisions/${promoted.candidate.id}/export-attempts`, {
      headers: exportHeaders,
      data: exportPayload,
    }),
    202,
  );
  await expect.poll(async () => (await expectJson<Record<string, number>>(
    await request.get('/api/test-support/counters'),
    200,
  )).RENDER_DOCX ?? 0).toBe(1);
  await switchActor(actors.approver);
  await page.goto(`/offers/${offer.id}/exports`);
  await expect(page.getByText('RUNNING', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('RUNNING', { exact: true })).toBeVisible();
  const duplicateExport = await expectJson<AttemptRecord>(
    await approver.post(`/api/v1/revisions/${promoted.candidate.id}/export-attempts`, {
      headers: exportHeaders,
      data: exportPayload,
    }),
    202,
  );
  expect(duplicateExport.id).toBe(exportAccepted.id);
  expect(await expectJson<AttemptRecord[]>(
    await approver.get(`/api/v1/revisions/${promoted.candidate.id}/export-attempts`),
    200,
  )).toHaveLength(1);
  expect((await request.post('/api/test-support/barriers/RENDER_DOCX/release')).status()).toBe(204);
  const exported = await waitForAttempt<AttemptRecord>(
    approver,
    `/api/v1/export-attempts/${exportAccepted.id}`,
  );
  expect(exported.status).toBe('SUCCEEDED');
  await page.reload();
  await expect(page.getByText('SUCCEEDED', { exact: true })).toBeVisible();

  const counters = await expectJson<Record<string, number>>(await request.get('/api/test-support/counters'), 200);
  expect(counters.SOURCE_STORE).toBe(1);
  expect(counters.REPLAY_AI).toBe(2);
  expect(counters.GATE_EVALUATION).toBe(1);
  expect(counters.RENDER_DOCX).toBe(1);
});

test('LIVE records provenance, never falls back, and failed retries remain distinct', async ({
  page,
  request,
  requestAs,
  asActor,
}, testInfo) => {
  test.setTimeout(180_000);
  recordEvidence(testInfo, [
    'PW-FR-015',
    'PW-FR-017',
    'PW-FR-019',
    'PW-FR-020',
    'PW-FR-066',
    'PW-FR-067',
    'PW-US1-AS8',
    'PW-US5-AS2',
    'PW-US5-AS3',
    'PW-US5-AS5',
    'PW-TR-03-F',
    'PW-TR-04-F',
  ]);
  await resetPlatform(request);
  const ready = await createOfferWithProcessedSource(requestAs, 'Live isolation response');
  const author = requestAs(actors.author);
  await asActor(actors.author);
  await page.goto(`/offers/${ready.offer.id}/workspace`);
  await page.getByRole('radio', { name: 'Live' }).check();

  const fault = await request.post('/api/test-support/faults', {
    data: { operation: 'LIVE_AI', times: 100, code: 'LIVE_PROVIDER_TIMEOUT' },
  });
  expect(fault.status()).toBe(204);
  await page.getByRole('button', { name: 'Generate revision' }).click();
  await expect(page.getByText('FAILED', { exact: true })).toBeVisible();
  await expect(page.getByText(/LIVE_PROVIDER_TIMEOUT|controlled failure/i)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No active revision' })).toBeVisible();
  await expect(page.getByText('SUCCEEDED', { exact: true })).toHaveCount(0);

  const afterFailure = await expectJson<AttemptRecord[]>(
    await author.get(`/api/v1/offers/${ready.offer.id}/generation-attempts`),
    200,
  );
  expect(afterFailure).toHaveLength(1);
  expect(afterFailure[0].status).toBe('FAILED');
  const failedId = afterFailure[0].id;
  const failedAttemptIds = new Set([failedId]);

  for (let iteration = 1; iteration < 100; iteration += 1) {
    const accepted = await expectJson<AttemptRecord>(
      await author.post(`/api/v1/offers/${ready.offer.id}/generation-attempts`, {
        headers: commandHeaders(`live-failure-${iteration}`),
        data: { mode: 'LIVE' },
      }),
      202,
    );
    const terminal = await waitForAttempt<AttemptRecord>(
      author,
      `/api/v1/generation-attempts/${accepted.id}`,
    );
    expect(terminal.status).toBe('FAILED');
    expect(terminal.failureCode).toBe('LIVE_PROVIDER_TIMEOUT');
    expect(terminal.resultingRevisionId).toBeNull();
    expect(terminal.outputHash).toBeNull();
    failedAttemptIds.add(terminal.id);
  }

  const failedAttempts = await expectJson<AttemptRecord[]>(
    await author.get(`/api/v1/offers/${ready.offer.id}/generation-attempts`),
    200,
  );
  expect(failedAttempts).toHaveLength(100);
  expect(failedAttemptIds.size).toBe(100);
  expect(failedAttempts.every((attempt) => attempt.status === 'FAILED')).toBe(true);
  expect(failedAttempts.every((attempt) => attempt.failureCode === 'LIVE_PROVIDER_TIMEOUT')).toBe(true);
  expect(failedAttempts.every((attempt) => attempt.resultingRevisionId === null)).toBe(true);
  expect(await expectJson<RevisionRecord[]>(
    await author.get(`/api/v1/offers/${ready.offer.id}/revisions`),
    200,
  )).toEqual([]);
  expect((await expectJson<OfferRecord>(
    await author.get(`/api/v1/offers/${ready.offer.id}`),
    200,
  )).activeRevisionId).toBeNull();
  const failedCounters = await expectJson<Record<string, number>>(
    await request.get('/api/test-support/counters'),
    200,
  );
  expect(failedCounters.LIVE_AI).toBe(100);
  expect(failedCounters.REPLAY_AI ?? 0).toBe(0);

  expect((await request.post('/api/test-support/live-output-faults', {
    data: { times: 1 },
  })).status()).toBe(204);
  await page.getByRole('button', { name: 'Generate revision' }).click();
  await expect(page.getByText('Invalid live provider content.', { exact: true })).toBeVisible();
  const afterInvalidOutput = await expectJson<AttemptRecord[]>(
    await author.get(`/api/v1/offers/${ready.offer.id}/generation-attempts`),
    200,
  );
  expect(afterInvalidOutput).toHaveLength(101);
  expect(afterInvalidOutput.find((attempt) => attempt.failureCode === 'LIVE_PROVIDER_INVALID_OUTPUT'))
    .toMatchObject({
      status: 'FAILED',
      failureCode: 'LIVE_PROVIDER_INVALID_OUTPUT',
      failureMessage: 'Invalid live provider content.',
      resultingRevisionId: null,
      outputHash: null,
    });
  expect(await expectJson<RevisionRecord[]>(
    await author.get(`/api/v1/offers/${ready.offer.id}/revisions`),
    200,
  )).toEqual([]);
  const invalidOutputCounters = await expectJson<Record<string, number>>(
    await request.get('/api/test-support/counters'),
    200,
  );
  expect(invalidOutputCounters.LIVE_AI).toBe(101);
  expect(invalidOutputCounters.REPLAY_AI ?? 0).toBe(0);

  await page.getByRole('button', { name: 'Generate revision' }).click();
  await expect(page.getByText('SUCCEEDED', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Active web offer' })).toBeVisible();
  const afterRetry = await expectJson<AttemptRecord[]>(
    await author.get(`/api/v1/offers/${ready.offer.id}/generation-attempts`),
    200,
  );
  expect(afterRetry).toHaveLength(102);
  expect(afterRetry.find((attempt) => attempt.id === failedId)?.status).toBe('FAILED');
  expect(afterRetry.filter((attempt) => attempt.status === 'FAILED')).toHaveLength(101);
  const successfulRetry = afterRetry.find((attempt) => attempt.status === 'SUCCEEDED');
  expect(successfulRetry?.id).toBeTruthy();
  expect(successfulRetry?.status).toBe('SUCCEEDED');
  expect(successfulRetry?.generationRuntime).toBeTruthy();
  expect(successfulRetry?.provider).toBe(successfulRetry?.generationRuntime?.provider);
  expect(successfulRetry?.model).toBe(successfulRetry?.generationRuntime?.model);
  const pinnedProvider = successfulRetry?.generationRuntime?.provider;
  const pinnedModel = successfulRetry?.generationRuntime?.model;
  expect(pinnedProvider).toBeTruthy();
  expect(pinnedModel).toBeTruthy();

  const liveSummary = page.locator('details').filter({ hasText: 'LIVE' }).filter({ hasText: 'SUCCEEDED' }).first();
  await liveSummary.locator('summary').click();
  await expect(liveSummary.getByText(pinnedProvider!, { exact: true })).toBeVisible();
  await expect(liveSummary.getByText(pinnedModel!, { exact: true })).toBeVisible();
  await expect(liveSummary.getByText(/Input hash/)).toBeVisible();

  const liveCounters = await expectJson<Record<string, number>>(
    await request.get('/api/test-support/counters'),
    200,
  );
  expect(liveCounters.LIVE_AI).toBe(102);
  expect(liveCounters.REPLAY_AI ?? 0).toBe(0);

  const replayReady = await createOfferWithProcessedSource(requestAs, 'Replay mismatch response');
  const mismatch = await expectJson<AttemptRecord>(
    await author.post(`/api/v1/offers/${replayReady.offer.id}/generation-attempts`, {
      headers: commandHeaders('replay-mismatch'),
      data: {
        mode: 'REPLAY',
        replayPackageVersionId: '99999999-9999-9999-9999-999999999999',
      },
    }),
    202,
  );
  const mismatchTerminal = await waitForAttempt<AttemptRecord>(
    author,
    `/api/v1/generation-attempts/${mismatch.id}`,
  );
  expect(mismatchTerminal.status).toBe('FAILED');
  expect(mismatchTerminal.failureCode).toBe('REPLAY_INPUT_MISMATCH');
  const mismatchOffer = await expectJson<OfferRecord>(
    await author.get(`/api/v1/offers/${replayReady.offer.id}`),
    200,
  );
  expect(mismatchOffer.activeRevisionId).toBeNull();
  const finalCounters = await expectJson<Record<string, number>>(
    await request.get('/api/test-support/counters'),
    200,
  );
  expect(finalCounters.LIVE_AI).toBe(102);
  expect(finalCounters.REPLAY_AI).toBe(1);

  const legacyAttempt = { ...afterRetry.find((attempt) => attempt.id === failedId)! };
  delete legacyAttempt.retrievalSnapshotId;
  delete legacyAttempt.retrievalSnapshot;
  await page.route(`**/api/v1/offers/${ready.offer.id}/generation-attempts`, async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([legacyAttempt]) });
      return;
    }
    await route.continue();
  });
  await page.goto(`/offers/${ready.offer.id}/workspace`);
  await expect(page.getByText('Not recorded for this legacy attempt')).toBeVisible();
});
