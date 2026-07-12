import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { recordEvidence } from '../fixtures/evidence';
import { actors } from '../fixtures/actors';
import { expect, test } from '../fixtures/test';
import {
  commandHeaders,
  expectJson,
  resetPlatform,
  waitForAttempt,
  type OfferRecord,
} from '../fixtures/workflow';

const sources = resolve(dirname(fileURLToPath(import.meta.url)), '../fixtures/sources');
const streamVersionId = '10000000-0000-0000-0000-000000000001';

interface StreamDefinition {
  deliverables: Array<{
    key: string;
    kind: 'WEB_OFFER' | 'DOCX' | 'XLSX' | 'TRACEABILITY_MANIFEST';
    required: boolean;
    templateVersionId?: string;
  }>;
}

interface CitationRecord {
  id: string;
  sourceVersionId: string;
  sourceSha256: string;
  locator: Record<string, unknown>;
  excerpt: string;
  supportType: string;
}

interface RevisionRecord {
  id: string;
  normalizedContent: Record<string, unknown>;
  contentUnits: Array<{
    id: string;
    stableKey: string;
    citations: CitationRecord[];
  }>;
}

interface SourceVersionRecord {
  id: string;
  replacesVersionId: string | null;
  versionNumber: number;
  status: string;
  sha256: string;
}

test('Author creates a pinned, cited offer and retains history through source replacement', async ({
  page,
  request,
  requestAs,
  asActor,
}, testInfo) => {
  test.setTimeout(90_000);
  recordEvidence(testInfo, [
    'PW-FR-001',
    'PW-FR-010',
    'PW-FR-011',
    'PW-FR-018',
    'PW-FR-022',
    'PW-FR-023',
    'PW-FR-024',
    'PW-FR-025',
    'PW-FR-028',
    'PW-US1-AS1',
    'PW-US1-AS3',
    'PW-US1-AS4',
    'PW-US1-AS5',
    'PW-US1-AS7',
    'PW-US1-AS9',
    'PW-RT-01-S',
    'PW-RT-02-S',
    'PW-RT-03-S',
    'PW-RT-04-S',
    'PW-RT-13-S',
    'PW-TR-01-S',
    'PW-TR-02-S',
    'PW-RJ-AUTHOR-001',
  ]);
  await resetPlatform(request);
  await asActor(actors.author);
  const author = requestAs(actors.author);

  await page.goto('/streams');
  await expect(page.getByRole('heading', { name: 'Offer streams' })).toBeVisible();
  await expect(page.getByRole('table', { name: 'Published offer streams' })).toContainText(
    'Light maintenance response',
  );
  const streamDefinition = await expectJson<StreamDefinition>(
    await author.get('/api/v1/streams/light_maintenance_response/versions/1'),
    200,
  );
  expect(streamDefinition.deliverables).toHaveLength(4);
  expect(streamDefinition.deliverables).toEqual(expect.arrayContaining([
    expect.objectContaining({ key: 'web_offer', kind: 'WEB_OFFER', required: true }),
    expect.objectContaining({ key: 'offer_docx', kind: 'DOCX', required: true }),
    expect.objectContaining({ key: 'pricing_xlsx', kind: 'XLSX', required: true }),
    expect.objectContaining({ key: 'traceability_manifest', kind: 'TRACEABILITY_MANIFEST', required: true }),
  ]));
  expect(streamDefinition.deliverables.find((item) => item.kind === 'DOCX')?.templateVersionId).toMatch(
    /^[a-f0-9-]{36}$/,
  );
  expect(streamDefinition.deliverables.find((item) => item.kind === 'XLSX')?.templateVersionId).toMatch(
    /^[a-f0-9-]{36}$/,
  );
  await page.getByRole('link', { name: /Create offer from Light maintenance response version 1/ }).click();

  await expect(page.getByRole('heading', { name: 'Create offer' })).toBeVisible();
  await expect(page.getByLabel('Published stream version')).toHaveValue(streamVersionId);
  await page.getByLabel('Offer title').fill('Northstar maintenance response');
  await page.getByRole('button', { name: 'Create offer', exact: true }).click();

  await expect(page.getByRole('heading', { name: 'Source intake' })).toBeVisible();
  await expect(page.getByRole('table', { name: 'Source input requirements' })).toContainText(
    'Customer requirements',
  );
  await page.getByLabel('Source file').setInputFiles(resolve(sources, 'requirements.txt'));
  await page.getByRole('button', { name: 'Upload source' }).click();
  await expect(page.getByText('SUCCEEDED', { exact: true })).toBeVisible();
  const sourceRow = page.getByRole('row').filter({ hasText: 'Customer requirements' });
  const firstHashCell = sourceRow.locator('td.technical[title]');
  await expect(firstHashCell).toHaveAttribute('title', /^[a-f0-9]{64}$/);
  const firstSourceHash = await firstHashCell.getAttribute('title');

  await page.getByRole('link', { name: 'Open workspace' }).click();
  await expect(page.getByRole('heading', { name: 'Offer workspace' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Replay' })).not.toBeChecked();
  await expect(page.getByRole('radio', { name: 'Live' })).not.toBeChecked();
  await expect(page.getByRole('button', { name: 'Generate revision' })).toBeDisabled();
  await page.getByRole('radio', { name: 'Replay' }).check();
  await page.getByRole('button', { name: 'Generate revision' }).click();
  await expect(page.getByRole('heading', { name: 'Active web offer' })).toBeVisible();
  const replayAttempt = page.locator('details').filter({ hasText: 'REPLAY' }).first();
  await expect(replayAttempt.locator('summary')).toContainText('REPLAY');
  await expect(replayAttempt.locator('summary')).toContainText('SUCCEEDED');
  await replayAttempt.locator('summary').click();
  await expect(replayAttempt.getByText('Retrieval snapshot', { exact: true })).toBeVisible();
  await expect(replayAttempt.getByText('Retrieval integrity', { exact: true })).toBeVisible();
  await expect(replayAttempt.getByText('Embedding model', { exact: true })).toBeVisible();
  await expect(replayAttempt.getByText('Selected evidence', { exact: true })).toBeVisible();
  await expect(replayAttempt).toContainText('elcathon-hash-embedding-v1');
  await expect(replayAttempt).toContainText('Rank 1');

  const revisionLink = page.getByRole('link', { name: 'Open revision' });
  const revisionHref = await revisionLink.getAttribute('href');
  expect(revisionHref).toMatch(/^\/offers\/[a-f0-9-]+\/revisions\/[a-f0-9-]+$/);
  const offerId = revisionHref!.split('/')[2];
  const revisionId = revisionHref!.split('/').at(-1)!;
  const persistedRevision = await expectJson<RevisionRecord>(
    await author.get(`/api/v1/revisions/${revisionId}`),
    200,
  );
  const executiveUnit = persistedRevision.contentUnits.find((unit) => unit.stableKey === 'executive_summary');
  expect(executiveUnit).toBeTruthy();
  expect(executiveUnit!.citations).toHaveLength(1);
  const expectedCitation = executiveUnit!.citations[0]!;
  expect(expectedCitation.sourceSha256).toBe(firstSourceHash);

  const activeUnit = page.getByRole('article', { name: 'Executive summary', exact: true });
  const citationLink = activeUnit.getByRole('link', {
    name: 'View citation 1 evidence for Executive summary',
  });
  await expect(citationLink).toHaveAttribute(
    'href',
    `${revisionHref}#citation-${expectedCitation.id}`,
  );
  await citationLink.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`${revisionHref}#citation-${expectedCitation.id}$`));
  await expect(page.getByRole('heading', { name: 'Offer revision' })).toBeVisible();
  await expect(page.getByText('executive_summary', { exact: true })).toBeVisible();
  await expect(page.getByText('SUPPORTED', { exact: true })).toBeVisible();
  const citation = page.locator(`#citation-${expectedCitation.id}`);
  await citation.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(citation).toHaveJSProperty('open', true);
  await expect(citation.getByText('Source integrity')).toBeVisible();
  await expect(citation.getByText('Location')).toBeVisible();
  await expect(citation.getByText('Excerpt')).toBeVisible();
  await expect(citation.locator('dd.technical').first()).toHaveText(expectedCitation.sourceVersionId);
  await expect(citation.locator('summary')).toContainText(expectedCitation.excerpt.slice(0, 80));
  await expect(citation.locator('summary')).toContainText(expectedCitation.supportType);
  const originalSourceVersion = expectedCitation.sourceVersionId;

  const backToUnit = citation.getByRole('link', { name: 'Back to content unit executive_summary' });
  await backToUnit.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`/offers/${offerId}/workspace#unit-${executiveUnit!.id}$`));
  await expect(page.getByRole('article', { name: 'Executive summary', exact: true })).toBeVisible();
  await page.getByRole('navigation', { name: 'Offer views' }).getByRole('link', { name: 'Sources' }).click();
  await page.getByLabel('Replacement file').setInputFiles(resolve(sources, 'requirements-v2.txt'));
  const replaceSource = page.getByRole('button', { name: 'Replace source' });
  await expect(replaceSource).toBeEnabled();
  await replaceSource.click();
  const replacedSourceRow = page.getByRole('row').filter({ hasText: 'Customer requirements' });
  await expect(replacedSourceRow).toContainText('Version 2');
  await expect(replacedSourceRow.getByText('SUCCEEDED', { exact: true })).toBeVisible();
  const sourceVersions = await expectJson<SourceVersionRecord[]>(
    await author.get(`/api/v1/offers/${offerId}/source-versions`),
    200,
  );
  expect(sourceVersions.map((source) => source.versionNumber).sort()).toEqual([1, 2]);
  const replacement = sourceVersions.find((source) => source.versionNumber === 2)!;
  expect(replacement.replacesVersionId).toBe(originalSourceVersion);
  expect(replacement.sha256).not.toBe(firstSourceHash);

  await page.goto(revisionHref!);
  const retainedCitation = page.locator(`#citation-${expectedCitation.id}`);
  await retainedCitation.locator('summary').click();
  await expect(retainedCitation.locator('dd.technical').first()).toHaveText(originalSourceVersion);
  const baseRevisionId = revisionHref!.split('/').at(-1)!;
  await page.getByLabel('Revision reason').fill('Clarify the reviewed maintenance scope.');
  const executiveSummary = page.getByLabel('Executive summary');
  const clarifiedSummary = `${await executiveSummary.inputValue()} Author clarification retained as an immutable child.`;
  await executiveSummary.fill(clarifiedSummary);
  await page.getByRole('button', { name: 'Create revision' }).click();
  await expect(page).toHaveURL(new RegExp(`/offers/.+/revisions/(?!${baseRevisionId}$).+`));
  await expect(page.getByText(baseRevisionId, { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Historical revision' })).toBeVisible();
  await expect(page.getByLabel('Revision reason')).toHaveCount(0);
  const manualRevisionId = page.url().split('/').at(-1)!;
  const manualRevision = await expectJson<RevisionRecord>(
    await author.get(`/api/v1/revisions/${manualRevisionId}`),
    200,
  );
  expect(manualRevision.normalizedContent.executiveSummary).toBe(clarifiedSummary);

  await page.getByRole('link', { name: 'Offers' }).click();
  const persistedOfferRow = page.getByRole('table', { name: 'Offers' })
    .getByRole('row')
    .filter({ hasText: 'Northstar maintenance response' });
  await expect(persistedOfferRow).toBeVisible();
  await expect(persistedOfferRow.getByRole('link', { name: /^Open offer OFF-/ })).toBeVisible();

  const persisted = await expectJson<OfferRecord>(
    await author.get(`/api/v1/offers/${offerId}`),
    200,
  );
  expect(persisted.streamVersionId).toBe(streamVersionId);
  expect(persisted.streamVersionNumber).toBe(1);
});

test('Author sees missing and failed source evidence and can recover without a false success', async ({
  page,
  request,
  requestAs,
  asActor,
}, testInfo) => {
  test.setTimeout(90_000);
  recordEvidence(testInfo, [
    'PW-FR-012',
    'PW-FR-013',
    'PW-US1-AS2',
    'PW-TR-01-F',
    'PW-TR-02-F',
  ]);
  await resetPlatform(request);
  const author = requestAs(actors.author);
  const offer = await expectJson<OfferRecord>(await author.post('/api/v1/offers', {
    headers: commandHeaders('missing-source-offer'),
    data: { streamVersionId, title: 'Failure recovery response' },
  }), 201);
  await asActor(actors.author);

  await page.goto(`/offers/${offer.id}/workspace`);
  await expect(page.getByRole('heading', { name: 'No active revision' })).toBeVisible();
  await page.getByRole('radio', { name: 'Replay' }).check();
  await expect(page.getByRole('button', { name: 'Generate revision' })).toBeDisabled();

  await request.post('/api/test-support/faults', {
    data: { operation: 'SOURCE_STORE', times: 1, code: 'E2E_SOURCE_EXTRACTION_FAILED' },
  });
  await page.goto(`/offers/${offer.id}/sources`);
  await page.getByLabel('Source file').setInputFiles(resolve(sources, 'requirements.txt'));
  await page.getByRole('button', { name: 'Upload source' }).click();
  await expect(page.getByText('FAILED', { exact: true })).toBeVisible();
  await expect(page.getByText(/E2E_SOURCE_EXTRACTION_FAILED|controlled failure/i)).toBeVisible();
  await expect(page.getByText('SUCCEEDED', { exact: true })).toHaveCount(0);

  await page.getByLabel('Replacement file').setInputFiles(resolve(sources, 'requirements.txt'));
  const replaceSource = page.getByRole('button', { name: 'Replace source' });
  await expect(replaceSource).toBeEnabled();
  await replaceSource.click();
  const sourceRow = page.getByRole('row').filter({ hasText: 'Customer requirements' });
  await expect(sourceRow).toContainText('Version 2');
  await expect(sourceRow.getByText('SUCCEEDED', { exact: true })).toBeVisible();
  const recoveredVersions = await expectJson<SourceVersionRecord[]>(
    await author.get(`/api/v1/offers/${offer.id}/source-versions`),
    200,
  );
  expect(recoveredVersions).toEqual(expect.arrayContaining([
    expect.objectContaining({ versionNumber: 1, status: 'FAILED' }),
    expect.objectContaining({ versionNumber: 2, status: 'SUCCEEDED' }),
  ]));

  const concurrentOffer = await expectJson<OfferRecord>(await author.post('/api/v1/offers', {
    headers: commandHeaders('concurrent-source-offer'),
    data: { streamVersionId, title: 'Concurrent source readiness response' },
  }), 201);
  expect((await request.put('/api/test-support/barriers/SOURCE_STORE')).status()).toBe(204);
  const sourceFile = {
    name: 'requirements.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Concurrent source evidence must reach a stable ready state.'),
  };
  const acceptedSources = await Promise.all(['A', 'B'].map((suffix) =>
    author.post(`/api/v1/offers/${concurrentOffer.id}/source-versions`, {
      headers: commandHeaders(`concurrent-source-${suffix}`),
      multipart: {
        inputDefinitionKey: 'requirements',
        logicalName: `Concurrent requirements ${suffix}`,
        file: sourceFile,
      },
    }).then((response) => expectJson<SourceVersionRecord>(response, 202))));
  await Promise.all(acceptedSources.map((source) => waitForAttempt<SourceVersionRecord>(
    author,
    `/api/v1/source-versions/${source.id}`,
    ['PROCESSING'],
  )));
  expect((await request.post('/api/test-support/barriers/SOURCE_STORE/release')).status()).toBe(204);
  const completedSources = await Promise.all(acceptedSources.map((source) => waitForAttempt<SourceVersionRecord>(
    author,
    `/api/v1/source-versions/${source.id}`,
  )));
  for (const source of completedSources) {
    expect(source.status, JSON.stringify(source)).toBe('SUCCEEDED');
  }
  expect((await expectJson<OfferRecord>(
    await author.get(`/api/v1/offers/${concurrentOffer.id}`),
    200,
  )).state).toBe('READY_TO_GENERATE');
});
