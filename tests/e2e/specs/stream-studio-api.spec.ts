import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import type { APIRequestContext } from '@playwright/test';
import type { components } from '@elcathon/api-client';

import { actors } from '../fixtures/actors';
import { recordEvidence } from '../fixtures/evidence';
import {
  SEEDED,
  UNKNOWN_ID,
  commandHeaders,
  expectNoSecretFields,
  expectProblem,
  expectSha256,
  expectUuid,
  sha256,
} from '../fixtures/public-api';
import { expect, test } from '../fixtures/test';
import { expectJson, resetPlatform } from '../fixtures/workflow';

type AiRuntimeOption = components['schemas']['AiRuntimeOption'];
type CreateOfferRequest = components['schemas']['CreateOfferRequest'];
type CreateProposalRequest = components['schemas']['CreateStreamConfigurationProposalRequest'];
type DecideProposalRequest = components['schemas']['DecideStreamConfigurationProposalRequest'];
type DuplicateStreamRequest = components['schemas']['DuplicateStreamVersionRequest'];
type GenerationRuntime = components['schemas']['GenerationRuntimeConfiguration'];
type Offer = components['schemas']['Offer'];
type OfferDashboard = components['schemas']['OfferDashboard'];
type Proposal = components['schemas']['StreamConfigurationProposal'];
type ProposalDecision = components['schemas']['StreamConfigurationDecision'];
type StreamVersion = components['schemas']['StreamVersion'];
type TemplateVersion = components['schemas']['TemplateVersion'];
type UploadTemplateRequest = components['schemas']['UploadStreamTemplateRequest'];
type UpdateStreamRequest = components['schemas']['UpdateStreamVersionRequest'];
type ValidationSnapshot = components['schemas']['StreamVersionValidationSnapshot'];

const EVIDENCE = [
  'PW-API-listAiRuntimeOptions-S',
  'PW-API-listAiRuntimeOptions-N',
  'PW-API-duplicateStreamVersion-S',
  'PW-API-duplicateStreamVersion-N',
  'PW-API-uploadStreamTemplate-S',
  'PW-API-uploadStreamTemplate-N',
  'PW-API-validateStreamVersionDraft-S',
  'PW-API-validateStreamVersionDraft-N',
  'PW-API-listStreamConfigurationProposals-S',
  'PW-API-listStreamConfigurationProposals-N',
  'PW-API-createStreamConfigurationProposal-S',
  'PW-API-createStreamConfigurationProposal-N',
  'PW-API-decideStreamConfigurationProposal-S',
  'PW-API-decideStreamConfigurationProposal-N',
  'PW-API-getOfferDashboard-S',
  'PW-API-getOfferDashboard-N',
  'PW-SS-TR-01-S',
  'PW-SS-TR-01-F',
  'PW-SS-TR-02-S',
  'PW-SS-TR-02-F',
  'PW-SS-TR-03-S',
  'PW-SS-TR-03-F',
  'PW-SS-TR-04-S',
  'PW-SS-TR-04-F',
  'PW-SS-TR-05-S',
  'PW-SS-TR-05-F',
  'PW-SS-SC-004',
] as const;

const DOCX_MEDIA_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const XLSX_MEDIA_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const STUDIO_STEPS = ['overview', 'files', 'templates', 'calculations', 'checks', 'ai', 'review'] as const;
const docxBytes = readFileSync(templateFixturePath('maintenance-offer-template.docx'));
const xlsxBytes = readFileSync(templateFixturePath('maintenance-pricing-template.xlsx'));

function templateFixturePath(fileName: string): string {
  const repositoryPath = resolve('tests/e2e/fixtures/templates', fileName);
  if (existsSync(repositoryPath)) return repositoryPath;
  return resolve('fixtures/templates', fileName);
}

function templateMultipart(
  metadata: Omit<UploadTemplateRequest, 'file'>,
  fileName: string,
  mimeType: string,
  buffer: Buffer,
) {
  return {
    ...metadata,
    expectedDraftRevision: String(metadata.expectedDraftRevision),
    file: { name: fileName, mimeType, buffer },
  };
}

async function adminStreams(admin: APIRequestContext): Promise<StreamVersion[]> {
  return expectJson<StreamVersion[]>(await admin.get('/api/v1/admin/streams'), 200);
}

async function streamById(admin: APIRequestContext, streamVersionId: string): Promise<StreamVersion> {
  const stream = (await adminStreams(admin)).find((candidate) => candidate.id === streamVersionId);
  expect(stream, `stream version ${streamVersionId} must exist`).toBeDefined();
  return stream!;
}

async function proposals(admin: APIRequestContext, streamVersionId: string): Promise<Proposal[]> {
  return expectJson<Proposal[]>(
    await admin.get(`/api/v1/admin/stream-versions/${streamVersionId}/configuration-proposals`),
    200,
  );
}

async function waitForProposal(
  admin: APIRequestContext,
  streamVersionId: string,
  proposalId: string,
  terminalStatus: 'READY_FOR_REVIEW' | 'FAILED',
): Promise<Proposal> {
  let latest: Proposal | undefined;
  await expect.poll(async () => {
    latest = (await proposals(admin, streamVersionId)).find((candidate) => candidate.id === proposalId);
    return latest?.status;
  }, {
    message: `waiting for configuration proposal ${proposalId} to reach ${terminalStatus}`,
    timeout: 20_000,
    intervals: [20, 50, 100, 200],
  }).toBe(terminalStatus);
  return latest!;
}

function expectSanitizedRuntime(value: unknown): void {
  expectNoSecretFields(value);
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

test('feature-004 API operations preserve immutable stream design and dashboard truth', async ({
  request,
  requestAs,
}, testInfo) => {
  test.setTimeout(300_000);
  recordEvidence(testInfo, EVIDENCE);
  await resetPlatform(request);

  const admin = requestAs(actors.admin);
  const author = requestAs(actors.author);
  let runtime!: GenerationRuntime;
  let duplicated!: StreamVersion;
  let docxTemplate!: TemplateVersion;
  let xlsxTemplate!: TemplateVersion;
  let baseDraftRevision = 0;
  let appliedDraftRevision = 0;

  await test.step('runtime catalog exposes only the sanitized Spring-profile preset', async () => {
    const options = await expectJson<AiRuntimeOption[]>(
      await admin.get('/api/v1/admin/ai-runtime-options'),
      200,
    );
    expect(options).toHaveLength(1);
    const selected = options[0]!;
    expect(selected).toMatchObject({
      presetKey: 'spring-profile-default',
      presetVersion: 1,
      default: true,
      available: true,
      provider: expect.any(String),
      model: expect.any(String),
      adapterVersion: expect.any(String),
    });
    expect(selected.parameterDefinitions.map((parameter) => parameter.key).sort())
      .toEqual(['maxTokens', 'temperature', 'timeoutSeconds']);
    expectSanitizedRuntime(options);
    runtime = {
      presetKey: selected.presetKey,
      presetVersion: selected.presetVersion,
      model: selected.model,
      parameters: { temperature: 0.2, maxTokens: 2048, timeoutSeconds: 120 },
    };

    const streamsBeforeDeniedRead = await adminStreams(admin);
    await expectProblem(
      await author.get('/api/v1/admin/ai-runtime-options'),
      403,
      'ROLE_REQUIRED',
    );
    expect(await adminStreams(admin)).toEqual(streamsBeforeDeniedRead);
  });

  await test.step('duplicate creates one independent idempotent draft and never mutates its source', async () => {
    const before = await adminStreams(admin);
    const sourceBefore = before.find((stream) => stream.id === SEEDED.streamVersionId);
    expect(sourceBefore).toBeDefined();
    const duplicateBody: DuplicateStreamRequest = {
      streamKey: 'maintenance_studio_copy',
      name: 'Maintenance studio copy',
      description: 'Independent schema-two stream studio draft',
    };
    const headers = commandHeaders('stream-studio-duplicate-001');
    duplicated = await expectJson<StreamVersion>(
      await admin.post(`/api/v1/admin/stream-versions/${SEEDED.streamVersionId}/duplicates`, {
        headers,
        data: duplicateBody,
      }),
      201,
    );
    expectUuid(duplicated.id);
    expect(duplicated).toMatchObject({
      ...duplicateBody,
      copiedFromVersionId: SEEDED.streamVersionId,
      versionNumber: 1,
      draftRevision: 0,
      schemaVersion: 2,
      status: 'DRAFT',
      definitionHash: null,
    });

    const replayedDuplicate = await expectJson<StreamVersion>(
      await admin.post(`/api/v1/admin/stream-versions/${SEEDED.streamVersionId}/duplicates`, {
        headers,
        data: duplicateBody,
      }),
      201,
    );
    expect(replayedDuplicate).toEqual(duplicated);
    const after = await adminStreams(admin);
    expect(after).toHaveLength(before.length + 1);
    expect(after.find((stream) => stream.id === SEEDED.streamVersionId)).toEqual(sourceBefore);

    const countBeforeDeniedCommands = after.length;
    await expectProblem(
      await author.post(`/api/v1/admin/stream-versions/${SEEDED.streamVersionId}/duplicates`, {
        headers: commandHeaders('stream-studio-duplicate-denied'),
        data: { ...duplicateBody, streamKey: 'denied_studio_copy' } satisfies DuplicateStreamRequest,
      }),
      403,
      'ROLE_REQUIRED',
    );
    await expectProblem(
      await admin.post(`/api/v1/admin/stream-versions/${UNKNOWN_ID}/duplicates`, {
        headers: commandHeaders('stream-studio-duplicate-missing'),
        data: { ...duplicateBody, streamKey: 'missing_source_copy' } satisfies DuplicateStreamRequest,
      }),
      404,
      'STREAM_VERSION_NOT_FOUND',
    );
    await expectProblem(
      await admin.post(`/api/v1/admin/stream-versions/${duplicated.id}/duplicates`, {
        headers: commandHeaders('stream-studio-duplicate-draft'),
        data: { ...duplicateBody, streamKey: 'copy_of_draft' } satisfies DuplicateStreamRequest,
      }),
      409,
      'DUPLICATE_SOURCE_NOT_PUBLISHED',
    );
    await expectProblem(
      await admin.post(`/api/v1/admin/stream-versions/${SEEDED.streamVersionId}/duplicates`, {
        headers: commandHeaders('stream-studio-duplicate-key-conflict'),
        data: duplicateBody,
      }),
      409,
      'STREAM_ALREADY_EXISTS',
    );
    expect(await adminStreams(admin)).toHaveLength(countBeforeDeniedCommands);
    expect((await streamById(admin, SEEDED.streamVersionId))).toEqual(sourceBefore);
  });

  await test.step('DOCX and XLSX uploads retain exact structure, formulas, and content hashes', async () => {
    const docxMetadata: Omit<UploadTemplateRequest, 'file'> = {
      templateKey: 'maintenance_offer_docx',
      name: 'Maintenance offer document',
      purpose: 'OUTPUT',
      expectedDraftRevision: 0,
    };
    docxTemplate = await expectJson<TemplateVersion>(
      await admin.post(`/api/v1/admin/stream-versions/${duplicated.id}/templates`, {
        headers: commandHeaders('stream-studio-docx-upload'),
        multipart: templateMultipart(
          docxMetadata,
          'maintenance-offer-template.docx',
          DOCX_MEDIA_TYPE,
          docxBytes,
        ),
      }),
      201,
    );
    expectUuid(docxTemplate.id);
    expect(docxTemplate).toMatchObject({
      streamVersionId: duplicated.id,
      templateKey: docxMetadata.templateKey,
      purpose: 'OUTPUT',
      mediaType: DOCX_MEDIA_TYPE,
      sizeBytes: docxBytes.length,
      sha256: sha256(docxBytes),
      analyzerVersion: 'office-structure-v1',
      status: 'READY',
      warnings: [],
    });
    expect(docxTemplate.regions.filter((region) => region.kind === 'HEADING').map((region) => region.label))
      .toEqual(['Maintenance offer', 'Service commitments']);
    expect(docxTemplate.regions.filter((region) => region.kind === 'PLACEHOLDER')
      .map((region) => region.locator.placeholder).sort())
      .toEqual(['executive_summary', 'response_hours', 'service_name']);
    expect((await streamById(admin, duplicated.id)).draftRevision).toBe(1);

    const xlsxMetadata: Omit<UploadTemplateRequest, 'file'> = {
      templateKey: 'maintenance_pricing_xlsx',
      name: 'Maintenance pricing workbook',
      purpose: 'OUTPUT',
      expectedDraftRevision: 1,
    };
    xlsxTemplate = await expectJson<TemplateVersion>(
      await admin.post(`/api/v1/admin/stream-versions/${duplicated.id}/templates`, {
        headers: commandHeaders('stream-studio-xlsx-upload'),
        multipart: templateMultipart(
          xlsxMetadata,
          'maintenance-pricing-template.xlsx',
          XLSX_MEDIA_TYPE,
          xlsxBytes,
        ),
      }),
      201,
    );
    expect(xlsxTemplate).toMatchObject({
      streamVersionId: duplicated.id,
      templateKey: xlsxMetadata.templateKey,
      purpose: 'OUTPUT',
      mediaType: XLSX_MEDIA_TYPE,
      sizeBytes: xlsxBytes.length,
      sha256: sha256(xlsxBytes),
      analyzerVersion: 'office-structure-v1',
      status: 'READY',
      warnings: [],
    });
    expect(xlsxTemplate.regions).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: 'SHEET', label: 'Pricing', locator: { sheetName: 'Pricing' } }),
      expect.objectContaining({
        kind: 'FORMULA',
        formulaText: 'B2*C2',
        locator: { sheetName: 'Pricing', cellReference: 'D2' },
      }),
      expect.objectContaining({
        kind: 'FORMULA',
        formulaText: 'ROUND(SUM(D2:D2),2)',
        locator: { sheetName: 'Pricing', cellReference: 'D3' },
      }),
    ]));
    baseDraftRevision = 2;
    const afterUploads = await streamById(admin, duplicated.id);
    expect(afterUploads.draftRevision).toBe(baseDraftRevision);
    expect(afterUploads.templates?.map((template) => template.id))
      .toEqual([docxTemplate.id, xlsxTemplate.id]);

    const stableDraft = structuredClone(afterUploads);
    await expectProblem(
      await author.post(`/api/v1/admin/stream-versions/${duplicated.id}/templates`, {
        headers: commandHeaders('stream-studio-upload-denied'),
        multipart: templateMultipart(
          { ...docxMetadata, templateKey: 'denied_docx', expectedDraftRevision: baseDraftRevision },
          'maintenance-offer-template.docx',
          DOCX_MEDIA_TYPE,
          docxBytes,
        ),
      }),
      403,
      'ROLE_REQUIRED',
    );
    await expectProblem(
      await admin.post(`/api/v1/admin/stream-versions/${UNKNOWN_ID}/templates`, {
        headers: commandHeaders('stream-studio-upload-missing'),
        multipart: templateMultipart(
          { ...docxMetadata, templateKey: 'missing_docx', expectedDraftRevision: 0 },
          'maintenance-offer-template.docx',
          DOCX_MEDIA_TYPE,
          docxBytes,
        ),
      }),
      404,
      'STREAM_VERSION_NOT_FOUND',
    );
    await expectProblem(
      await admin.post(`/api/v1/admin/stream-versions/${duplicated.id}/templates`, {
        headers: commandHeaders('stream-studio-upload-stale'),
        multipart: templateMultipart(
          { ...docxMetadata, templateKey: 'stale_docx', expectedDraftRevision: 1 },
          'maintenance-offer-template.docx',
          DOCX_MEDIA_TYPE,
          docxBytes,
        ),
      }),
      409,
      'DRAFT_REVISION_STALE',
    );
    await expectProblem(
      await admin.post(`/api/v1/admin/stream-versions/${duplicated.id}/templates`, {
        headers: commandHeaders('stream-studio-upload-unsafe'),
        multipart: templateMultipart(
          { ...docxMetadata, templateKey: 'unsafe_docx', expectedDraftRevision: baseDraftRevision },
          'unsafe-template.docx',
          DOCX_MEDIA_TYPE,
          Buffer.from('not an Office Open XML package'),
        ),
      }),
      422,
      'UNSAFE_TEMPLATE',
    );
    expect(await streamById(admin, duplicated.id)).toEqual(stableDraft);
  });

  await test.step('validation creates an immutable grouped snapshot without changing the draft', async () => {
    const baseline = await streamById(admin, duplicated.id);
    const headers = commandHeaders('stream-studio-validation-invalid');
    const requestBody = { expectedDraftRevision: baseline.draftRevision! };
    const snapshot = await expectJson<ValidationSnapshot>(
      await admin.post(`/api/v1/admin/stream-versions/${duplicated.id}/validations`, {
        headers,
        data: requestBody,
      }),
      201,
    );
    expectUuid(snapshot.id);
    expectUuid(snapshot.validatedBy);
    expectSha256(snapshot.configurationHash);
    expect(snapshot).toMatchObject({
      streamVersionId: duplicated.id,
      draftRevision: baseline.draftRevision,
      valid: false,
      validatedAt: expect.any(String),
    });
    expect(snapshot.groups.length).toBeGreaterThan(0);
    expect(snapshot.groups.map(({ step }) => step))
      .toEqual(STUDIO_STEPS.filter((step) => snapshot.groups.some((group) => group.step === step)));
    expect(new Set(snapshot.groups.map(({ step }) => step)).size).toBe(snapshot.groups.length);
    for (const group of snapshot.groups) {
      expect(STUDIO_STEPS).toContain(group.step);
      expect(group.issues.length).toBeGreaterThan(0);
      expect(group.issues.map(({ field }) => field)).toEqual(
        [...group.issues.map(({ field }) => field)].sort(),
      );
      expect(group.issues).toEqual(expect.arrayContaining([
        expect.objectContaining({
          field: expect.any(String),
          code: expect.any(String),
          message: expect.any(String),
        }),
      ]));
    }

    const replayed = await expectJson<ValidationSnapshot>(
      await admin.post(`/api/v1/admin/stream-versions/${duplicated.id}/validations`, {
        headers,
        data: requestBody,
      }),
      201,
    );
    expect(replayed).toEqual(snapshot);
    await expectProblem(
      await author.post(`/api/v1/admin/stream-versions/${duplicated.id}/validations`, {
        headers: commandHeaders('stream-studio-validation-denied'),
        data: requestBody,
      }),
      403,
      'ROLE_REQUIRED',
    );
    await expectProblem(
      await admin.post(`/api/v1/admin/stream-versions/${UNKNOWN_ID}/validations`, {
        headers: commandHeaders('stream-studio-validation-missing'),
        data: { expectedDraftRevision: 0 },
      }),
      404,
      'STREAM_VERSION_NOT_FOUND',
    );
    await expectProblem(
      await admin.post(`/api/v1/admin/stream-versions/${duplicated.id}/validations`, {
        headers: commandHeaders('stream-studio-validation-stale'),
        data: { expectedDraftRevision: baseline.draftRevision! - 1 },
      }),
      409,
      'DRAFT_REVISION_STALE',
    );
    await expectProblem(
      await admin.post(`/api/v1/admin/stream-versions/${duplicated.id}/validations`, {
        headers: commandHeaders('stream-studio-validation-malformed'),
        data: {},
      }),
      422,
      'EXPECTED_DRAFT_REVISION_REQUIRED',
    );
    expect(await streamById(admin, duplicated.id)).toEqual(baseline);
  });

  await test.step('REPLAY proposals are deterministic, persisted first, and never mutate the draft', async () => {
    const baseline = await streamById(admin, duplicated.id);
    const requestBody: CreateProposalRequest = {
      mode: 'REPLAY',
      brief: 'Create a maintenance response using the uploaded document and pricing workbook.',
      selectedTemplateVersionIds: [docxTemplate.id, xlsxTemplate.id],
      expectedDraftRevision: baseDraftRevision,
      runtime,
    };
    const accepted: Proposal[] = [];
    for (const suffix of ['one', 'two', 'stale']) {
      const response = await admin.post(
        `/api/v1/admin/stream-versions/${duplicated.id}/configuration-proposals`,
        { headers: commandHeaders(`stream-studio-proposal-${suffix}`), data: requestBody },
      );
      expect(response.headers()['location'])
        .toBe(`/api/v1/admin/stream-versions/${duplicated.id}/configuration-proposals`);
      const proposal = await expectJson<Proposal>(response, 202);
      expect(proposal).toMatchObject({
        streamVersionId: duplicated.id,
        baseDraftRevision,
        mode: 'REPLAY',
        status: 'PENDING',
        selectedTemplateVersionIds: requestBody.selectedTemplateVersionIds,
        decision: null,
      });
      expectUuid(proposal.id);
      expectSha256(proposal.inputHash);
      accepted.push(proposal);
    }
    expect(await streamById(admin, duplicated.id)).toEqual(baseline);

    const ready = await Promise.all(accepted.map((proposal) =>
      waitForProposal(admin, duplicated.id, proposal.id, 'READY_FOR_REVIEW')));
    expect(ready[0]!.inputHash).toBe(ready[1]!.inputHash);
    expect(ready[0]!.outputHash).toBe(ready[1]!.outputHash);
    expect(ready[0]!.groups).toEqual(ready[1]!.groups);
    expect(ready.every((proposal) => proposal.mode === 'REPLAY')).toBe(true);
    ready.forEach((proposal) => {
      expectSha256(proposal.outputHash);
      expect(proposal.groups.length).toBeGreaterThan(0);
      expect(proposal.failureCode).toBeNull();
      expect(proposal.decision).toBeNull();
    });
    expect(await streamById(admin, duplicated.id)).toEqual(baseline);

    const listed = await proposals(admin, duplicated.id);
    expect(listed.map((proposal) => proposal.id)).toEqual(expect.arrayContaining(accepted.map(({ id }) => id)));
    const proposalCount = listed.length;
    await expectProblem(
      await author.get(`/api/v1/admin/stream-versions/${duplicated.id}/configuration-proposals`),
      403,
      'ROLE_REQUIRED',
    );
    await expectProblem(
      await admin.get(`/api/v1/admin/stream-versions/${UNKNOWN_ID}/configuration-proposals`),
      404,
      'STREAM_VERSION_NOT_FOUND',
    );
    await expectProblem(
      await author.post(`/api/v1/admin/stream-versions/${duplicated.id}/configuration-proposals`, {
        headers: commandHeaders('stream-studio-proposal-denied'),
        data: requestBody,
      }),
      403,
      'ROLE_REQUIRED',
    );
    await expectProblem(
      await admin.post(`/api/v1/admin/stream-versions/${duplicated.id}/configuration-proposals`, {
        headers: commandHeaders('stream-studio-proposal-invalid-runtime'),
        data: { ...requestBody, runtime: { presetKey: 'untrusted-runtime', parameters: {} } },
      }),
      422,
      'AI_RUNTIME_NOT_AVAILABLE',
    );
    expect(await proposals(admin, duplicated.id)).toHaveLength(proposalCount);
    expect(await streamById(admin, duplicated.id)).toEqual(baseline);

    const invalidOutput = await request.post('/api/test-support/live-output-faults', { data: { times: 1 } });
    expect(invalidOutput.status()).toBe(204);
    const failedAccepted = await expectJson<Proposal>(
      await admin.post(`/api/v1/admin/stream-versions/${duplicated.id}/configuration-proposals`, {
        headers: commandHeaders('stream-studio-proposal-live-failure'),
        data: { ...requestBody, mode: 'LIVE' } satisfies CreateProposalRequest,
      }),
      202,
    );
    expect(failedAccepted).toMatchObject({ mode: 'LIVE', status: 'PENDING' });
    const failed = await waitForProposal(admin, duplicated.id, failedAccepted.id, 'FAILED');
    expect(failed).toMatchObject({
      mode: 'LIVE',
      status: 'FAILED',
      failureCode: 'LIVE_PROVIDER_INVALID_OUTPUT',
      outputHash: null,
      groups: [],
      decision: null,
    });
    expect(await streamById(admin, duplicated.id)).toEqual(baseline);

    const invariantBaseline = await streamById(admin, duplicated.id);
    const injectHundredFailures = await request.post('/api/test-support/live-output-faults', {
      data: { times: 100 },
    });
    expect(injectHundredFailures.status()).toBe(204);
    const acceptedFailures: Proposal[] = [];
    const cases = Array.from({ length: 100 }, (_, index) => index + 1);
    for (let offset = 0; offset < cases.length; offset += 10) {
      const batch = await Promise.all(cases.slice(offset, offset + 10).map(async (caseNumber) => {
        const response = await admin.post(
          `/api/v1/admin/stream-versions/${duplicated.id}/configuration-proposals`,
          {
            headers: commandHeaders(`stream-studio-failure-invariant-${caseNumber}`),
            data: {
              ...requestBody,
              mode: 'LIVE',
              brief: `Controlled immutable failure case ${caseNumber}.`,
            } satisfies CreateProposalRequest,
          },
        );
        return expectJson<Proposal>(response, 202);
      }));
      expect(batch.every((proposal) => proposal.status === 'PENDING')).toBe(true);
      acceptedFailures.push(...batch);
    }
    expect(new Set(acceptedFailures.map(({ id }) => id)).size).toBe(100);
    const failureIds = new Set(acceptedFailures.map(({ id }) => id));
    let terminalFailures: Proposal[] = [];
    await expect.poll(async () => {
      terminalFailures = (await proposals(admin, duplicated.id))
        .filter(({ id }) => failureIds.has(id));
      return terminalFailures.filter(({ status }) => status === 'FAILED').length;
    }, {
      message: 'waiting for all 100 controlled proposal failures',
      timeout: 90_000,
      intervals: [50, 100, 250, 500],
    }).toBe(100);
    expect(terminalFailures).toHaveLength(100);
    for (const terminal of terminalFailures) {
      expect(terminal).toMatchObject({
        mode: 'LIVE',
        status: 'FAILED',
        failureCode: 'LIVE_PROVIDER_INVALID_OUTPUT',
        outputHash: null,
        groups: [],
        decision: null,
      });
    }
    const invariantAfter = await streamById(admin, duplicated.id);
    expect(invariantAfter.draftRevision).toBe(invariantBaseline.draftRevision);
    expect(invariantAfter.definitionHash).toBe(invariantBaseline.definitionHash);
    expect(invariantAfter.generationRuntime?.configurationHash)
      .toBe(invariantBaseline.generationRuntime?.configurationHash);
    expect(invariantAfter).toEqual(invariantBaseline);

    const dismissedBody: DecideProposalRequest = {
      outcome: 'DISMISSED',
      selectedGroups: [],
      reason: 'Keep this deterministic option for trace evidence only.',
      expectedDraftRevision: baseDraftRevision,
    };
    const dismissed = await expectJson<ProposalDecision>(
      await admin.post(`/api/v1/admin/stream-configuration-proposals/${ready[0]!.id}/decisions`, {
        headers: commandHeaders('stream-studio-proposal-dismiss'),
        data: dismissedBody,
      }),
      200,
    );
    expect(dismissed).toMatchObject({
      proposalId: ready[0]!.id,
      outcome: 'DISMISSED',
      selectedGroups: [],
      baseDraftRevision,
      resultingDraftRevision: baseDraftRevision,
    });
    expect(dismissed.beforeHash).toBe(dismissed.afterHash);
    expect((await proposals(admin, duplicated.id)).find(({ id }) => id === ready[0]!.id)?.decision)
      .toEqual(dismissed);
    expect(await streamById(admin, duplicated.id)).toEqual(baseline);

    const selectedGroups = ready[1]!.groups.map((group) => group.key);
    expect(new Set(selectedGroups).size).toBe(selectedGroups.length);
    const applyBody: DecideProposalRequest = {
      outcome: 'APPLIED',
      selectedGroups,
      reason: 'Apply the complete deterministic stream proposal.',
      expectedDraftRevision: baseDraftRevision,
    };
    await expectProblem(
      await author.post(`/api/v1/admin/stream-configuration-proposals/${ready[1]!.id}/decisions`, {
        headers: commandHeaders('stream-studio-proposal-apply-denied'),
        data: applyBody,
      }),
      403,
      'ROLE_REQUIRED',
    );
    expect(await streamById(admin, duplicated.id)).toEqual(baseline);

    const applied = await expectJson<ProposalDecision>(
      await admin.post(`/api/v1/admin/stream-configuration-proposals/${ready[1]!.id}/decisions`, {
        headers: commandHeaders('stream-studio-proposal-apply'),
        data: applyBody,
      }),
      200,
    );
    appliedDraftRevision = baseDraftRevision + 1;
    expect(applied).toMatchObject({
      proposalId: ready[1]!.id,
      outcome: 'APPLIED',
      selectedGroups,
      baseDraftRevision,
      resultingDraftRevision: appliedDraftRevision,
    });
    expectSha256(applied.beforeHash);
    expectSha256(applied.afterHash);
    expect(applied.afterHash).not.toBe(applied.beforeHash);
    expect((await proposals(admin, duplicated.id)).find(({ id }) => id === ready[1]!.id)?.decision)
      .toEqual(applied);
    const afterApply = await streamById(admin, duplicated.id);
    expect(afterApply).toMatchObject({
      id: duplicated.id,
      schemaVersion: 2,
      draftRevision: appliedDraftRevision,
      status: 'DRAFT',
    });

    const beforeStaleDecision = structuredClone(afterApply);
    await expectProblem(
      await admin.post(`/api/v1/admin/stream-configuration-proposals/${ready[2]!.id}/decisions`, {
        headers: commandHeaders('stream-studio-decision-stale'),
        data: { ...applyBody, expectedDraftRevision: baseDraftRevision },
      }),
      409,
      'PROPOSAL_STALE',
    );
    await expectProblem(
      await admin.post(`/api/v1/admin/stream-configuration-proposals/${UNKNOWN_ID}/decisions`, {
        headers: commandHeaders('stream-studio-proposal-missing'),
        data: { ...applyBody, expectedDraftRevision: appliedDraftRevision },
      }),
      404,
      'PROPOSAL_NOT_FOUND',
    );
    expect((await proposals(admin, duplicated.id)).find(({ id }) => id === ready[2]!.id)?.decision).toBeNull();
    expect(await streamById(admin, duplicated.id)).toEqual(beforeStaleDecision);
  });

  await test.step('publication pins the applied runtime/templates and rejects an invalid draft without mutation', async () => {
    const invalidDraft = await expectJson<StreamVersion>(await admin.post('/api/v1/admin/streams', {
      headers: commandHeaders('stream-studio-invalid-draft'),
      data: { streamKey: 'invalid_studio_draft', name: 'Invalid studio draft' },
    }), 201);
    expectUuid(invalidDraft.generationPolicyVersionId);
    expect(invalidDraft.draftRevision).toBe(0);
    const invalidDefinition: UpdateStreamRequest = {
      name: invalidDraft.name,
      description: invalidDraft.description ?? undefined,
      generationPolicyVersionId: invalidDraft.generationPolicyVersionId,
      replayPackageVersionId: invalidDraft.replayPackageVersionId,
      inputs: [],
      deliverables: [],
      gates: [],
      expectedDraftRevision: invalidDraft.draftRevision!,
    };
    const invalidBeforePublish = await expectJson<StreamVersion>(
      await admin.put(`/api/v1/admin/stream-versions/${invalidDraft.id}`, {
        headers: commandHeaders('stream-studio-invalidate-draft'),
        data: invalidDefinition,
      }),
      200,
    );
    await expectProblem(
      await admin.post(`/api/v1/admin/stream-versions/${invalidDraft.id}/publish`, {
        headers: commandHeaders('stream-studio-invalid-publish'),
      }),
      422,
      'STREAM_DEFINITION_INVALID',
    );
    expect(await streamById(admin, invalidDraft.id)).toEqual(invalidBeforePublish);

    const validBeforeSnapshot = await streamById(admin, duplicated.id);
    const validSnapshot = await expectJson<ValidationSnapshot>(
      await admin.post(`/api/v1/admin/stream-versions/${duplicated.id}/validations`, {
        headers: commandHeaders('stream-studio-validation-valid'),
        data: { expectedDraftRevision: validBeforeSnapshot.draftRevision! },
      }),
      201,
    );
    expect(validSnapshot).toMatchObject({
      streamVersionId: duplicated.id,
      draftRevision: validBeforeSnapshot.draftRevision,
      valid: true,
      groups: [],
    });
    expectSha256(validSnapshot.configurationHash);
    expect(await streamById(admin, duplicated.id)).toEqual(validBeforeSnapshot);

    const sourceBeforePublish = await streamById(admin, SEEDED.streamVersionId);
    const published = await expectJson<StreamVersion>(
      await admin.post(`/api/v1/admin/stream-versions/${duplicated.id}/publish`, {
        headers: commandHeaders('stream-studio-valid-publish'),
      }),
      200,
    );
    expect(published).toMatchObject({
      id: duplicated.id,
      status: 'PUBLISHED',
      schemaVersion: 2,
      draftRevision: appliedDraftRevision,
      copiedFromVersionId: SEEDED.streamVersionId,
    });
    expectSha256(published.definitionHash);
    expect(published.generationRuntime).toMatchObject({
      presetKey: runtime.presetKey,
      presetVersion: 1,
      provider: expect.any(String),
      model: expect.any(String),
      adapterVersion: expect.any(String),
      configurationHash: expect.any(String),
    });
    expectSha256(published.generationRuntime?.configurationHash);
    expect(published.templates?.map((template) => template.sha256))
      .toEqual(expect.arrayContaining([sha256(docxBytes), sha256(xlsxBytes)]));
    expect(await streamById(admin, SEEDED.streamVersionId)).toEqual(sourceBeforePublish);
  });

  await test.step('dashboard returns a truthful typed overview while rejected reads have no mutation', async () => {
    const offerBody: CreateOfferRequest = {
      streamVersionId: duplicated.id,
      title: 'Stream studio dashboard offer',
    };
    const offer = await expectJson<Offer>(await author.post('/api/v1/offers', {
      headers: commandHeaders('stream-studio-dashboard-offer'),
      data: offerBody,
    }), 201);
    const offerBeforeReads = await expectJson<Offer>(await author.get(`/api/v1/offers/${offer.id}`), 200);
    const dashboard = await expectJson<OfferDashboard>(
      await author.get(`/api/v1/offers/${offer.id}/dashboard`),
      200,
    );
    expect(dashboard.offer).toEqual(offerBeforeReads);
    expect(dashboard.progress.map((stage) => stage.key))
      .toEqual(['SOURCES', 'GENERATION', 'REVIEW', 'GATES', 'APPROVAL', 'EXPORT']);
    expect(dashboard.sources).toMatchObject({ required: 1, ready: 0, processing: 0, failed: 0 });
    expect(dashboard.revisions).toMatchObject({ total: 0, candidates: 0, activeRevisionId: null });
    expect(dashboard.feedback).toEqual({ total: 0, blocking: 0 });
    expect(dashboard.nextAction).toMatchObject({
      key: 'ADD_SOURCES',
      href: `/offers/${offer.id}/sources`,
      allowedRoles: ['AUTHOR'],
    });
    expect(dashboard.views.filter((view) => view.visible).map((view) => view.key))
      .toEqual(expect.arrayContaining(['OVERVIEW', 'OFFER', 'SOURCES', 'TRACE']));

    await expectProblem(
      await author.get(`/api/v1/offers/${UNKNOWN_ID}/dashboard`),
      404,
      'OFFER_NOT_FOUND',
    );
    await expectProblem(
      await request.get(`/api/v1/offers/${offer.id}/dashboard`),
      401,
      'AUTHENTICATION_REQUIRED',
    );
    expect(await expectJson<Offer>(await author.get(`/api/v1/offers/${offer.id}`), 200))
      .toEqual(offerBeforeReads);
  });
});
