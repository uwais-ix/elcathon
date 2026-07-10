import { recordEvidence } from '../fixtures/evidence';
import { actors } from '../fixtures/actors';
import { expect, test } from '../fixtures/test';
import {
  commandHeaders,
  createOfferWithProcessedSource,
  expectJson,
  resetPlatform,
  waitForAttempt,
  type AttemptRecord,
  type OfferRecord,
} from '../fixtures/workflow';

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
    'PW-FR-064',
    'PW-FR-065',
    'PW-US5-AS1',
    'PW-US5-AS4',
    'PW-TR-03-S',
    'PW-TR-04-S',
  ]);
  await resetPlatform(request);
  const ready = await createOfferWithProcessedSource(requestAs, 'Replay determinism response');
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
  await generate.click();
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

  const released = await request.post('/api/test-support/barriers/REPLAY_AI/release');
  expect(released.status()).toBe(204);
  const first = await waitForAttempt<AttemptRecord>(
    author,
    `/api/v1/generation-attempts/${blockedAttempts[0].id}`,
  );
  expect(first.status).toBe('SUCCEEDED');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Active web offer' })).toBeVisible();
  await expect(page.getByText('REPLAY', { exact: true }).first()).toBeVisible();

  const outputHashes = new Set<string>();
  const inputHashes = new Set<string>();
  outputHashes.add(String(first.outputHash));
  inputHashes.add(String(first.inputHash));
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
  }
  expect(outputHashes.size).toBe(1);
  expect(inputHashes.size).toBe(1);
  const attempts = await expectJson<AttemptRecord[]>(
    await author.get(`/api/v1/offers/${ready.offer.id}/generation-attempts`),
    200,
  );
  expect(attempts).toHaveLength(100);
  const counters = await expectJson<Record<string, number>>(await request.get('/api/test-support/counters'), 200);
  expect(counters.REPLAY_AI).toBe(100);
  expect(counters.LIVE_AI ?? 0).toBe(0);
});

test('LIVE records provenance, never falls back, and failed retries remain distinct', async ({
  page,
  request,
  requestAs,
  asActor,
}, testInfo) => {
  test.setTimeout(120_000);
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
    data: { operation: 'LIVE_AI', times: 1, code: 'LIVE_PROVIDER_TIMEOUT' },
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

  await page.getByRole('button', { name: 'Generate revision' }).click();
  await expect(page.getByText('SUCCEEDED', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Active web offer' })).toBeVisible();
  const liveSummary = page.locator('details').filter({ hasText: 'LIVE' }).first();
  await liveSummary.locator('summary').click();
  await expect(liveSummary.getByText('test-live', { exact: true })).toBeVisible();
  await expect(liveSummary.getByText('test-model', { exact: true })).toBeVisible();
  await expect(liveSummary.getByText(/Input hash/)).toBeVisible();

  const afterRetry = await expectJson<AttemptRecord[]>(
    await author.get(`/api/v1/offers/${ready.offer.id}/generation-attempts`),
    200,
  );
  expect(afterRetry).toHaveLength(2);
  expect(afterRetry.find((attempt) => attempt.id === failedId)?.status).toBe('FAILED');
  const successfulRetry = afterRetry.find((attempt) => attempt.id !== failedId);
  expect(successfulRetry?.id).toBeTruthy();
  expect(successfulRetry?.status).toBe('SUCCEEDED');

  const liveCounters = await expectJson<Record<string, number>>(
    await request.get('/api/test-support/counters'),
    200,
  );
  expect(liveCounters.LIVE_AI).toBe(2);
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
  expect(finalCounters.LIVE_AI).toBe(2);
  expect(finalCounters.REPLAY_AI).toBe(1);
});
