import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import type { APIRequestContext } from '@playwright/test';

import { actors } from '../fixtures/actors';
import { recordEvidence } from '../fixtures/evidence';
import {
  SEEDED,
  UNKNOWN_ID,
  blockOperation,
  commandHeaders,
  expectNoSecretFields,
  expectProblem,
  expectSha256,
  expectUuid,
  failNext,
  findByField,
  jsonArrayResponse,
  jsonResponse,
  operationCounters,
  pollStatus,
  releaseOperation,
  resetApi,
  sha256,
  streamDefinition,
  type JsonRecord,
} from '../fixtures/public-api';
import { expect, test } from '../fixtures/test';

const EVIDENCE = [
  'PW-API-getSession-S',
  'PW-API-getSession-N',
  'PW-API-listStreams-S',
  'PW-API-listStreams-N',
  'PW-API-getStreamVersion-S',
  'PW-API-getStreamVersion-N',
  'PW-API-listAdminStreamVersions-S',
  'PW-API-listAdminStreamVersions-N',
  'PW-API-createStreamDraft-S',
  'PW-API-createStreamDraft-N',
  'PW-API-listGateEvaluations-S',
  'PW-API-listGateEvaluations-N',
  'PW-API-createGateEvaluation-S',
  'PW-API-createGateEvaluation-N',
  'PW-API-getGateEvaluationAttempt-S',
  'PW-API-getGateEvaluationAttempt-N',
  'PW-API-acknowledgeAdvisoryGate-S',
  'PW-API-acknowledgeAdvisoryGate-N',
  'PW-API-listApprovalDecisions-S',
  'PW-API-listApprovalDecisions-N',
  'PW-API-createApprovalDecision-S',
  'PW-API-createApprovalDecision-N',
  'PW-API-listExportAttempts-S',
  'PW-API-listExportAttempts-N',
  'PW-API-createExportAttempt-S',
  'PW-API-createExportAttempt-N',
  'PW-API-getExportAttempt-S',
  'PW-API-getExportAttempt-N',
  'PW-API-downloadExportAsset-S',
  'PW-API-downloadExportAsset-N',
  'PW-API-getOfferTrace-S',
  'PW-API-getOfferTrace-N',
  'PW-API-listAuditEvents-S',
  'PW-API-listAuditEvents-N',
  'PW-API-createStreamVersionDraft-S',
  'PW-API-createStreamVersionDraft-N',
  'PW-API-updateStreamVersionDraft-S',
  'PW-API-updateStreamVersionDraft-N',
  'PW-API-publishStreamVersion-S',
  'PW-API-publishStreamVersion-N',
  'PW-API-retireStreamVersion-S',
  'PW-API-retireStreamVersion-N',
  'PW-API-listUsers-S',
  'PW-API-listUsers-N',
  'PW-API-listRoleAssignments-S',
  'PW-API-listRoleAssignments-N',
  'PW-API-createRoleAssignment-S',
  'PW-API-createRoleAssignment-N',
  'PW-API-revokeRoleAssignment-S',
  'PW-API-revokeRoleAssignment-N',
  'PW-API-listOffers-S',
  'PW-API-listOffers-N',
  'PW-API-createOffer-S',
  'PW-API-createOffer-N',
  'PW-API-getOffer-S',
  'PW-API-getOffer-N',
  'PW-API-listSourceVersions-S',
  'PW-API-listSourceVersions-N',
  'PW-API-uploadSourceVersion-S',
  'PW-API-uploadSourceVersion-N',
  'PW-API-getSourceVersion-S',
  'PW-API-getSourceVersion-N',
  'PW-API-downloadSourceVersion-S',
  'PW-API-downloadSourceVersion-N',
  'PW-API-listGenerationAttempts-S',
  'PW-API-listGenerationAttempts-N',
  'PW-API-createGenerationAttempt-S',
  'PW-API-createGenerationAttempt-N',
  'PW-API-getGenerationAttempt-S',
  'PW-API-getGenerationAttempt-N',
  'PW-API-listRevisions-S',
  'PW-API-listRevisions-N',
  'PW-API-getRevision-S',
  'PW-API-getRevision-N',
  'PW-API-createManualRevision-S',
  'PW-API-createManualRevision-N',
  'PW-API-listFeedback-S',
  'PW-API-listFeedback-N',
  'PW-API-createFeedback-S',
  'PW-API-createFeedback-N',
  'PW-API-getRevisionComparison-S',
  'PW-API-getRevisionComparison-N',
  'PW-API-decideRevision-S',
  'PW-API-decideRevision-N',
  'PW-TR-12-S',
  'PW-TR-12-F',
] as const;

const requirementsV1 = readFileSync(sourceFixturePath('requirements.txt'));
const requirementsV2 = readFileSync(sourceFixturePath('requirements-v2.txt'));

function sourceFixturePath(fileName: string): string {
  const repositoryPath = resolve('tests/e2e/fixtures/sources', fileName);
  if (existsSync(repositoryPath)) return repositoryPath;
  return resolve('fixtures/sources', fileName);
}

function records(value: unknown): JsonRecord[] {
  expect(Array.isArray(value)).toBe(true);
  return value as JsonRecord[];
}

function record(value: unknown): JsonRecord {
  expect(value).toBeTruthy();
  expect(Array.isArray(value)).toBe(false);
  expect(typeof value).toBe('object');
  return value as JsonRecord;
}

function postCommand(
  api: APIRequestContext,
  path: string,
  key: string,
  data?: unknown,
) {
  return api.post(path, {
    headers: commandHeaders(key),
    ...(data === undefined ? {} : { data }),
  });
}

function putCommand(api: APIRequestContext, path: string, key: string, data: unknown) {
  return api.put(path, { headers: commandHeaders(key), data });
}

function sourceMultipart(buffer: Buffer, sourceResourceId?: string) {
  return {
    inputDefinitionKey: 'requirements',
    logicalName: 'Customer requirements',
    ...(sourceResourceId ? { sourceResourceId } : {}),
    file: {
      name: sourceResourceId ? 'requirements-v2.txt' : 'requirements.txt',
      mimeType: 'text/plain',
      buffer,
    },
  };
}

test('all public operations preserve a correlated immutable offer lifecycle', async ({
  request,
  requestAs,
}, testInfo) => {
  test.setTimeout(180_000);
  recordEvidence(testInfo, EVIDENCE);
  await resetApi(request);

  const author = requestAs(actors.author);
  const reviewer = requestAs(actors.reviewer);
  const approver = requestAs(actors.approver);
  const admin = requestAs(actors.admin);

  let createdStreamVersionId = '';
  let successorDraftId = '';
  let offerId = '';
  let sourceVersionId = '';
  let currentSourceVersionId = '';
  let baseRevisionId = '';
  let candidateRevisionId = '';
  let manualRevisionId = '';
  let gateAttemptId = '';
  let approvalDecisionId = '';
  let exportAttemptId = '';

  await test.step('session and administration enforce identity and append-only role history', async () => {
    const session = await jsonResponse(await author.get('/api/v1/session'), 200);
    expect(session['actor']).toMatchObject({ subject: actors.author });
    expect(Array.isArray(session['roles'])).toBe(true);
    expect(session['roles']).toContain('AUTHOR');
    await expectProblem(await request.get('/api/v1/session'), 401, 'AUTHENTICATION_REQUIRED');

    const initialAdminStreams = await jsonArrayResponse(await admin.get('/api/v1/admin/streams'));
    expect(initialAdminStreams).toHaveLength(1);
    expect(initialAdminStreams[0]).toMatchObject({
      id: SEEDED.streamVersionId,
      status: 'PUBLISHED',
    });
    await expectProblem(await author.get('/api/v1/admin/streams'), 403, 'ROLE_REQUIRED');

    const users = await jsonArrayResponse(await admin.get('/api/v1/admin/users'));
    expect(users.map((user) => user['subject'])).toEqual(expect.arrayContaining(Object.values(actors)));
    await expectProblem(await author.get('/api/v1/admin/users'), 403, 'ROLE_REQUIRED');

    const initialAssignments = await jsonArrayResponse(await admin.get('/api/v1/admin/role-assignments'));
    expect(initialAssignments.length).toBeGreaterThanOrEqual(8);
    await expectProblem(await author.get('/api/v1/admin/role-assignments'), 403, 'ROLE_REQUIRED');

    const authorUser = findByField(users, 'subject', actors.author);
    expectUuid(authorUser['id']);
    const assignmentBody = { userId: authorUser['id'], role: 'APPROVER', scopeType: 'GLOBAL' };
    const assignment = await jsonResponse(
      await postCommand(admin, '/api/v1/admin/role-assignments', 'api-role-create-001', assignmentBody),
      201,
    );
    expect(assignment).toMatchObject(assignmentBody);
    expectUuid(assignment['id']);

    const beforeDuplicateAssignments = await jsonArrayResponse(
      await admin.get('/api/v1/admin/role-assignments'),
    );
    await expectProblem(
      await postCommand(admin, '/api/v1/admin/role-assignments', 'api-role-duplicate-001', {
        userId: authorUser['id'],
        role: 'AUTHOR',
        scopeType: 'GLOBAL',
      }),
      409,
      'ROLE_ALREADY_ASSIGNED',
    );
    expect(await jsonArrayResponse(await admin.get('/api/v1/admin/role-assignments')))
      .toHaveLength(beforeDuplicateAssignments.length);

    const assignmentId = String(assignment['id']);
    const revoked = await jsonResponse(
      await postCommand(
        admin,
        `/api/v1/admin/role-assignments/${assignmentId}/revoke`,
        'api-role-revoke-001',
        { reason: 'API matrix cleanup' },
      ),
      200,
    );
    expect(revoked).toMatchObject({ id: assignmentId, revokeReason: 'API matrix cleanup' });
    expect(revoked['revokedAt']).toBeTruthy();
    const assignmentsAfterRevoke = await jsonArrayResponse(
      await admin.get('/api/v1/admin/role-assignments'),
    );
    await expectProblem(
      await postCommand(
        admin,
        `/api/v1/admin/role-assignments/${assignmentId}/revoke`,
        'api-role-revoke-again-001',
        { reason: 'Must not append another revocation' },
      ),
      409,
      'ROLE_ALREADY_REVOKED',
    );
    expect(await jsonArrayResponse(await admin.get('/api/v1/admin/role-assignments')))
      .toEqual(assignmentsAfterRevoke);

    const draft = await jsonResponse(
      await postCommand(admin, '/api/v1/admin/streams', 'api-stream-create-001', {
        streamKey: 'api_matrix_stream',
        name: 'API matrix stream',
        description: 'Pinned lifecycle used by public contract evidence',
      }),
      201,
    );
    createdStreamVersionId = String(draft['id']);
    expectUuid(createdStreamVersionId);
    expect(draft).toMatchObject({ streamKey: 'api_matrix_stream', versionNumber: 1, status: 'DRAFT' });

    const streamCountBeforeDeniedCreate = (
      await jsonArrayResponse(await admin.get('/api/v1/admin/streams'))
    ).length;
    await expectProblem(
      await postCommand(author, '/api/v1/admin/streams', 'api-stream-denied-001', {
        streamKey: 'forbidden_stream',
        name: 'Forbidden stream',
      }),
      403,
      'ROLE_REQUIRED',
    );
    expect(await jsonArrayResponse(await admin.get('/api/v1/admin/streams')))
      .toHaveLength(streamCountBeforeDeniedCreate);

    const definition = streamDefinition('API matrix stream v1');
    const updated = await jsonResponse(
      await putCommand(
        admin,
        `/api/v1/admin/stream-versions/${createdStreamVersionId}`,
        'api-stream-update-001',
        definition,
      ),
      200,
    );
    expect(updated).toMatchObject({ id: createdStreamVersionId, ...definition, status: 'DRAFT' });

    const seededBeforeImmutableUpdate = findByField(
      await jsonArrayResponse(await admin.get('/api/v1/admin/streams')),
      'id',
      SEEDED.streamVersionId,
    );
    await expectProblem(
      await putCommand(
        admin,
        `/api/v1/admin/stream-versions/${SEEDED.streamVersionId}`,
        'api-stream-update-published-001',
        streamDefinition('Illegal rewrite'),
      ),
      409,
      'PUBLISHED_VERSION_IMMUTABLE',
    );
    const seededAfterImmutableUpdate = findByField(
      await jsonArrayResponse(await admin.get('/api/v1/admin/streams')),
      'id',
      SEEDED.streamVersionId,
    );
    expect(seededAfterImmutableUpdate).toEqual(seededBeforeImmutableUpdate);

    const published = await jsonResponse(
      await postCommand(
        admin,
        `/api/v1/admin/stream-versions/${createdStreamVersionId}/publish`,
        'api-stream-publish-001',
      ),
      200,
    );
    expect(published).toMatchObject({ id: createdStreamVersionId, status: 'PUBLISHED' });
    expectSha256(published['definitionHash']);

    const successor = await jsonResponse(
      await postCommand(
        admin,
        '/api/v1/admin/streams/light_maintenance_response/versions',
        'api-stream-successor-001',
        { predecessorId: SEEDED.streamVersionId },
      ),
      201,
    );
    successorDraftId = String(successor['id']);
    expectUuid(successorDraftId);
    expect(successor).toMatchObject({
      predecessorId: SEEDED.streamVersionId,
      versionNumber: 2,
      status: 'DRAFT',
    });

    const versionsBeforeBadSuccessor = await jsonArrayResponse(await admin.get('/api/v1/admin/streams'));
    await expectProblem(
      await postCommand(
        admin,
        '/api/v1/admin/streams/unknown_stream/versions',
        'api-stream-successor-invalid-001',
        { predecessorId: SEEDED.streamVersionId },
      ),
      [404, 409],
    );
    expect(await jsonArrayResponse(await admin.get('/api/v1/admin/streams')))
      .toHaveLength(versionsBeforeBadSuccessor.length);

    await jsonResponse(
      await putCommand(
        admin,
        `/api/v1/admin/stream-versions/${successorDraftId}`,
        'api-stream-successor-incomplete-001',
        {
          ...streamDefinition('Incomplete successor'),
          inputs: [],
          deliverables: [],
          gates: [],
        },
      ),
      200,
    );
    await expectProblem(
      await postCommand(
        admin,
        `/api/v1/admin/stream-versions/${successorDraftId}/publish`,
        'api-stream-publish-invalid-001',
      ),
      422,
      'STREAM_DEFINITION_INVALID',
    );
    const draftAfterRejectedPublish = findByField(
      await jsonArrayResponse(await admin.get('/api/v1/admin/streams?status=DRAFT')),
      'id',
      successorDraftId,
    );
    expect(draftAfterRejectedPublish['status']).toBe('DRAFT');
  });

  await test.step('published catalog pins an offer while draft and retired definitions remain invisible', async () => {
    const selectableBeforeRetirement = await jsonArrayResponse(await author.get('/api/v1/streams'));
    expect(selectableBeforeRetirement.map((stream) => stream['versionId']))
      .toEqual(expect.arrayContaining([SEEDED.streamVersionId, createdStreamVersionId]));
    expect(selectableBeforeRetirement.every((stream) => stream['definitionHash'])).toBe(true);
    await expectProblem(await request.get('/api/v1/streams'), 401, 'AUTHENTICATION_REQUIRED');

    const seededVersion = await jsonResponse(
      await author.get('/api/v1/streams/light_maintenance_response/versions/1'),
      200,
    );
    expect(seededVersion).toMatchObject({
      id: SEEDED.streamVersionId,
      status: 'PUBLISHED',
      definitionHash: expect.any(String),
    });
    expect(records(seededVersion['inputs'])).not.toHaveLength(0);
    expect(records(seededVersion['deliverables']).map((item) => item['kind']))
      .toEqual(expect.arrayContaining(['WEB_OFFER', 'DOCX', 'XLSX', 'TRACEABILITY_MANIFEST']));
    await expectProblem(
      await author.get('/api/v1/streams/light_maintenance_response/versions/2'),
      404,
      'STREAM_VERSION_NOT_FOUND',
    );

    const createdOffer = await jsonResponse(
      await postCommand(author, '/api/v1/offers', 'api-offer-create-001', {
        streamVersionId: createdStreamVersionId,
        title: 'Metro fleet maintenance offer',
      }),
      201,
    );
    offerId = String(createdOffer['id']);
    expectUuid(offerId);
    expect(createdOffer).toMatchObject({
      title: 'Metro fleet maintenance offer',
      streamVersionId: createdStreamVersionId,
      streamKey: 'api_matrix_stream',
      streamVersionNumber: 1,
      state: 'DRAFT',
    });

    const retired = await jsonResponse(
      await postCommand(
        admin,
        `/api/v1/admin/stream-versions/${createdStreamVersionId}/retire`,
        'api-stream-retire-001',
        { reason: 'Pinned offer proves retirement compatibility' },
      ),
      200,
    );
    expect(retired).toMatchObject({ id: createdStreamVersionId, status: 'RETIRED' });
    expect(retired['retiredAt']).toBeTruthy();
    const retiredSnapshot = { ...retired };
    await expectProblem(
      await postCommand(
        admin,
        `/api/v1/admin/stream-versions/${createdStreamVersionId}/retire`,
        'api-stream-retire-again-001',
        { reason: 'Must not append another retirement' },
      ),
      409,
      'STREAM_NOT_PUBLISHED',
    );
    expect(findByField(
      await jsonArrayResponse(await admin.get('/api/v1/admin/streams?status=RETIRED')),
      'id',
      createdStreamVersionId,
    )).toEqual(retiredSnapshot);

    const pinnedOffer = await jsonResponse(await author.get(`/api/v1/offers/${offerId}`), 200);
    expect(pinnedOffer).toMatchObject({ id: offerId, streamVersionId: createdStreamVersionId });

    const offersBeforeRetiredCreate = await jsonArrayResponse(await author.get('/api/v1/offers'));
    await expectProblem(
      await postCommand(author, '/api/v1/offers', 'api-offer-retired-stream-001', {
        streamVersionId: createdStreamVersionId,
        title: 'Must not be created',
      }),
      409,
      'STREAM_NOT_PUBLISHED',
    );
    expect(await jsonArrayResponse(await author.get('/api/v1/offers'))).toEqual(offersBeforeRetiredCreate);

    const selectableAfterRetirement = await jsonArrayResponse(await author.get('/api/v1/streams'));
    expect(selectableAfterRetirement.map((stream) => stream['versionId']))
      .toEqual([SEEDED.streamVersionId]);
    await expectProblem(
      await author.get('/api/v1/streams/api_matrix_stream/versions/1'),
      404,
      'STREAM_VERSION_NOT_FOUND',
    );

    const offers = await jsonArrayResponse(await author.get('/api/v1/offers?state=DRAFT'));
    expect(offers.map((offer) => offer['id'])).toContain(offerId);
    await expectProblem(await request.get('/api/v1/offers'), 401, 'AUTHENTICATION_REQUIRED');
    await expectProblem(await author.get(`/api/v1/offers/${UNKNOWN_ID}`), 404, 'OFFER_NOT_FOUND');
  });

  await test.step('sources fail truthfully, retry idempotently, replace immutably, and download by checksum', async () => {
    expect(await jsonArrayResponse(await author.get(`/api/v1/offers/${offerId}/source-versions`)))
      .toEqual([]);
    await expectProblem(
      await author.get(`/api/v1/offers/${UNKNOWN_ID}/source-versions`),
      404,
      'OFFER_NOT_FOUND',
    );

    const sourceCountBeforeDeniedUpload = (
      await jsonArrayResponse(await author.get(`/api/v1/offers/${offerId}/source-versions`))
    ).length;
    await expectProblem(
      await reviewer.post(`/api/v1/offers/${offerId}/source-versions`, {
        headers: commandHeaders('api-source-denied-001'),
        multipart: sourceMultipart(requirementsV1),
      }),
      403,
      'ROLE_REQUIRED',
    );
    expect(await jsonArrayResponse(await author.get(`/api/v1/offers/${offerId}/source-versions`)))
      .toHaveLength(sourceCountBeforeDeniedUpload);

    await failNext(request, 'SOURCE_STORE', 'SOURCE_STORE_UNAVAILABLE');
    const firstKey = 'api-source-failed-001';
    const failedAcceptedResponse = await author.post(`/api/v1/offers/${offerId}/source-versions`, {
      headers: commandHeaders(firstKey),
      multipart: sourceMultipart(requirementsV1),
    });
    const failedAccepted = await jsonResponse(failedAcceptedResponse, 202);
    expect(failedAccepted['status']).toBe('PENDING');
    expectUuid(failedAccepted['id']);
    const failedPath = `/api/v1/source-versions/${String(failedAccepted['id'])}`;
    expect(failedAcceptedResponse.headers()['location']).toBe(failedPath);
    const failedSource = await pollStatus(author, failedPath, 'FAILED');
    expect(failedSource).toMatchObject({
      failureCode: 'SOURCE_STORE_UNAVAILABLE',
      status: 'FAILED',
    });
    const countersAfterFailure = await operationCounters(request);
    expect(countersAfterFailure['SOURCE_STORE']).toBe(1);

    const idempotentReplay = await jsonResponse(
      await author.post(`/api/v1/offers/${offerId}/source-versions`, {
        headers: commandHeaders(firstKey),
        multipart: sourceMultipart(requirementsV1),
      }),
      202,
    );
    expect(idempotentReplay['id']).toBe(failedAccepted['id']);
    expect(await operationCounters(request)).toEqual(countersAfterFailure);
    expect(await jsonArrayResponse(await author.get(`/api/v1/offers/${offerId}/source-versions`)))
      .toHaveLength(1);

    const successfulAcceptedResponse = await author.post(`/api/v1/offers/${offerId}/source-versions`, {
      headers: commandHeaders('api-source-retry-002'),
      multipart: sourceMultipart(requirementsV1),
    });
    const successfulAccepted = await jsonResponse(successfulAcceptedResponse, 202);
    expect(successfulAccepted['id']).not.toBe(failedAccepted['id']);
    sourceVersionId = String(successfulAccepted['id']);
    expect(successfulAcceptedResponse.headers()['location'])
      .toBe(`/api/v1/source-versions/${sourceVersionId}`);
    const source = await pollStatus(author, `/api/v1/source-versions/${sourceVersionId}`, 'SUCCEEDED');
    expect(source).toMatchObject({
      id: sourceVersionId,
      versionNumber: 1,
      inputDefinitionKey: 'requirements',
      mediaType: 'text/plain',
      sizeBytes: requirementsV1.length,
      status: 'SUCCEEDED',
    });
    expectSha256(source['sha256']);
    expect((await operationCounters(request))['SOURCE_STORE']).toBe(2);

    const replacementAccepted = await jsonResponse(
      await author.post(`/api/v1/offers/${offerId}/source-versions`, {
        headers: commandHeaders('api-source-replacement-001'),
        multipart: sourceMultipart(requirementsV2, String(source['sourceResourceId'])),
      }),
      202,
    );
    const replacement = await pollStatus(
      author,
      `/api/v1/source-versions/${String(replacementAccepted['id'])}`,
      'SUCCEEDED',
    );
    expect(replacement).toMatchObject({
      sourceResourceId: source['sourceResourceId'],
      replacesVersionId: sourceVersionId,
      versionNumber: 2,
      status: 'SUCCEEDED',
    });
    currentSourceVersionId = String(replacement['id']);

    const sources = await jsonArrayResponse(await author.get(`/api/v1/offers/${offerId}/source-versions`));
    expect(sources).toHaveLength(3);
    expect(sources.map((item) => item['status'])).toEqual(expect.arrayContaining(['FAILED', 'SUCCEEDED']));
    expect(findByField(sources, 'id', sourceVersionId)['sha256']).toBe(source['sha256']);

    const fetchedSource = await jsonResponse(await author.get(`/api/v1/source-versions/${sourceVersionId}`), 200);
    expect(fetchedSource).toEqual(source);
    await expectProblem(
      await author.get(`/api/v1/source-versions/${UNKNOWN_ID}`),
      404,
      'SOURCE_VERSION_NOT_FOUND',
    );

    const sourceDownload = await author.get(`/api/v1/source-versions/${sourceVersionId}/content`);
    expect(sourceDownload.status()).toBe(200);
    expect(sourceDownload.headers()['content-type']).toContain('text/plain');
    const downloadedSourceBytes = await sourceDownload.body();
    expect(downloadedSourceBytes).toEqual(requirementsV1);
    expect(sourceDownload.headers()['x-content-sha256']).toBe(sha256(downloadedSourceBytes));
    expect(sourceDownload.headers()['x-content-sha256']).toBe(source['sha256']);
    await expectProblem(
      await author.get(`/api/v1/source-versions/${UNKNOWN_ID}/content`),
      404,
      'SOURCE_VERSION_NOT_FOUND',
    );
  });

  await test.step('explicit replay generation persists provenance and immutable revisions', async () => {
    expect(await jsonArrayResponse(await author.get(`/api/v1/offers/${offerId}/generation-attempts`)))
      .toEqual([]);
    await expectProblem(
      await author.get(`/api/v1/offers/${UNKNOWN_ID}/generation-attempts`),
      404,
      'OFFER_NOT_FOUND',
    );

    const attemptsBeforeInvalid = await jsonArrayResponse(
      await author.get(`/api/v1/offers/${offerId}/generation-attempts`),
    );
    const countersBeforeInvalid = await operationCounters(request);
    await expectProblem(
      await postCommand(author, `/api/v1/offers/${offerId}/generation-attempts`, 'api-generation-invalid-001', {}),
      422,
      'FIELD_REQUIRED',
    );
    expect(await jsonArrayResponse(await author.get(`/api/v1/offers/${offerId}/generation-attempts`)))
      .toEqual(attemptsBeforeInvalid);
    expect(await operationCounters(request)).toEqual(countersBeforeInvalid);

    await blockOperation(request, 'REPLAY_AI');
    const acceptedResponse = await postCommand(
      author,
      `/api/v1/offers/${offerId}/generation-attempts`,
      'api-generation-replay-001',
      { mode: 'REPLAY', replayPackageVersionId: SEEDED.replayPackageVersionId },
    );
    const accepted = await jsonResponse(acceptedResponse, 202);
    expect(accepted['status']).toBe('PENDING');
    expectUuid(accepted['id']);
    const attemptId = String(accepted['id']);
    const attemptPath = `/api/v1/generation-attempts/${attemptId}`;
    expect(acceptedResponse.headers()['location']).toBe(attemptPath);
    const running = await pollStatus(author, attemptPath, 'RUNNING');
    expect(running['resultingRevisionId']).toBeNull();
    expect(await jsonArrayResponse(await author.get(`/api/v1/offers/${offerId}/revisions`))).toEqual([]);
    await releaseOperation(request, 'REPLAY_AI');

    const completed = await pollStatus(author, attemptPath, 'SUCCEEDED');
    baseRevisionId = String(completed['resultingRevisionId']);
    expectUuid(baseRevisionId);
    expect(completed).toMatchObject({
      id: attemptId,
      offerId,
      mode: 'REPLAY',
      status: 'SUCCEEDED',
      generationPolicyVersionId: SEEDED.policyVersionId,
      retrievalSnapshotId: expect.any(String),
      retrievalSnapshot: expect.any(Object),
      replayPackageVersionId: SEEDED.replayPackageVersionId,
      provider: null,
      model: null,
      promptTokens: null,
      completionTokens: null,
      failureCode: null,
      resultingRevisionId: baseRevisionId,
    });
    expectSha256(completed['inputHash']);
    expectSha256(completed['outputHash']);
    const retrievalSnapshot = record(completed['retrievalSnapshot']);
    expect(retrievalSnapshot['id']).toBe(completed['retrievalSnapshotId']);
    expect(retrievalSnapshot['generationPolicyVersionId']).toBe(SEEDED.policyVersionId);
    expect(retrievalSnapshot['embeddingModelKey']).toBe('elcathon-hash-embedding-v1');
    expect(retrievalSnapshot['sourceVersionIds']).toEqual([currentSourceVersionId]);
    expect(retrievalSnapshot['configuration']).toEqual({
      algorithmKey: 'HASHED_TOKEN_COSINE_V1',
      distanceMetric: 'COSINE',
      searchMode: 'EXACT_SOURCE_SCOPE',
      maxResults: 12,
      embeddingModelKey: 'elcathon-hash-embedding-v1',
      embeddingDimensions: 64,
    });
    expectSha256(retrievalSnapshot['queryHash']);
    expectSha256(retrievalSnapshot['inputHash']);
    expectSha256(retrievalSnapshot['snapshotHash']);
    const retrievalItems = records(retrievalSnapshot['items']);
    expect(retrievalItems.length).toBeGreaterThan(0);
    expect(retrievalItems[0]['id']).not.toBe(retrievalItems[0]['sourceChunkId']);
    expectNoSecretFields(completed);

    const attempts = await jsonArrayResponse(await author.get(`/api/v1/offers/${offerId}/generation-attempts`));
    expect(attempts).toHaveLength(1);
    expect(attempts[0]).toEqual(completed);
    const fetchedAttempt = await jsonResponse(await author.get(attemptPath), 200);
    expect(fetchedAttempt).toEqual(completed);
    await expectProblem(
      await author.get(`/api/v1/generation-attempts/${UNKNOWN_ID}`),
      404,
      'GENERATION_ATTEMPT_NOT_FOUND',
    );

    const revisions = await jsonArrayResponse(await author.get(`/api/v1/offers/${offerId}/revisions`));
    expect(revisions).toHaveLength(1);
    expect(revisions[0]).toMatchObject({ id: baseRevisionId, origin: 'GENERATION', status: 'ACTIVE' });
    await expectProblem(
      await author.get(`/api/v1/offers/${UNKNOWN_ID}/revisions`),
      404,
      'OFFER_NOT_FOUND',
    );

    const revision = await jsonResponse(await author.get(`/api/v1/revisions/${baseRevisionId}`), 200);
    expect(revision).toMatchObject({
      id: baseRevisionId,
      offerId,
      status: 'ACTIVE',
      schemaVersion: 1,
      unsupportedCount: 0,
      normalizedContent: expect.any(Object),
      contentUnits: expect.any(Array),
    });
    expectSha256(revision['contentHash']);
    const unit = records(revision['contentUnits'])[0];
    expect(unit).toMatchObject({ stableKey: 'executive_summary', supportStatus: 'SUPPORTED' });
    const citation = records(unit['citations'])[0];
    expect(citation).toMatchObject({ sourceVersionId: expect.any(String), sourceSha256: expect.any(String) });
    const sourceHistory = await jsonArrayResponse(
      await author.get(`/api/v1/offers/${offerId}/source-versions`),
    );
    const citedSource = findByField(sourceHistory, 'id', citation['sourceVersionId']);
    expect(citedSource['status']).toBe('SUCCEEDED');
    expect(citation['sourceSha256']).toBe(citedSource['sha256']);
    expect(records(retrievalSnapshot['items']).map((item) => item['sourceChunkId']))
      .toContain(citation['sourceChunkId']);
    await expectProblem(
      await author.get(`/api/v1/revisions/${UNKNOWN_ID}`),
      404,
      'REVISION_NOT_FOUND',
    );
  });

  await test.step('feedback creates candidates that compare and promote without rewriting their base', async () => {
    const revisionsBeforeInvalidManual = await jsonArrayResponse(
      await author.get(`/api/v1/offers/${offerId}/revisions`),
    );
    await expectProblem(
      await postCommand(
        author,
        `/api/v1/revisions/${baseRevisionId}/manual-revisions`,
        'api-manual-invalid-001',
        { reason: '', normalizedContent: { title: 'Invalid' }, expectedActiveRevisionId: baseRevisionId },
      ),
      422,
      'FIELD_REQUIRED',
    );
    expect(await jsonArrayResponse(await author.get(`/api/v1/offers/${offerId}/revisions`)))
      .toEqual(revisionsBeforeInvalidManual);

    const manual = await jsonResponse(
      await postCommand(
        author,
        `/api/v1/revisions/${baseRevisionId}/manual-revisions`,
        'api-manual-create-001',
        {
          reason: 'Correct the commercial summary without changing the source evidence',
          normalizedContent: {
            title: 'Metro fleet maintenance offer',
            executiveSummary: 'Manual candidate with explicit reviewer comparison.',
          },
          expectedActiveRevisionId: baseRevisionId,
        },
      ),
      201,
    );
    manualRevisionId = String(manual['id']);
    expectUuid(manualRevisionId);
    expect(manual).toMatchObject({
      parentRevisionId: baseRevisionId,
      origin: 'MANUAL',
      status: 'CANDIDATE',
    });

    expect(await jsonArrayResponse(await reviewer.get(`/api/v1/revisions/${baseRevisionId}/feedback`)))
      .toEqual([]);
    await expectProblem(
      await reviewer.get(`/api/v1/revisions/${UNKNOWN_ID}/feedback`),
      404,
      'REVISION_NOT_FOUND',
    );

    const feedbackBeforeInvalid = await jsonArrayResponse(
      await reviewer.get(`/api/v1/revisions/${baseRevisionId}/feedback`),
    );
    await expectProblem(
      await postCommand(author, `/api/v1/revisions/${baseRevisionId}/feedback`, 'api-feedback-denied-001', {
        category: 'COMPLETENESS',
        severity: 'HIGH',
        requestedChange: 'Denied',
        expectedOutcome: 'No row',
      }),
      403,
      'ROLE_REQUIRED',
    );
    await expectProblem(
      await postCommand(reviewer, `/api/v1/revisions/${baseRevisionId}/feedback`, 'api-feedback-invalid-001', {
        category: 'COMPLETENESS',
        severity: 'HIGH',
        requestedChange: '',
        expectedOutcome: '',
      }),
      422,
      'FIELD_REQUIRED',
    );
    expect(await jsonArrayResponse(await reviewer.get(`/api/v1/revisions/${baseRevisionId}/feedback`)))
      .toEqual(feedbackBeforeInvalid);

    const base = await jsonResponse(await reviewer.get(`/api/v1/revisions/${baseRevisionId}`), 200);
    const contentUnitId = String(records(base['contentUnits'])[0]['id']);
    const feedback = await jsonResponse(
      await postCommand(reviewer, `/api/v1/revisions/${baseRevisionId}/feedback`, 'api-feedback-create-001', {
        contentUnitId,
        category: 'COMPLETENESS',
        severity: 'HIGH',
        requestedChange: 'Add the contractual four-hour response target.',
        expectedOutcome: 'The offer states a grounded four-hour target.',
      }),
      201,
    );
    expect(feedback).toMatchObject({
      revisionId: baseRevisionId,
      contentUnitId,
      category: 'COMPLETENESS',
      severity: 'HIGH',
    });
    expect(await jsonArrayResponse(await reviewer.get(`/api/v1/revisions/${baseRevisionId}/feedback`)))
      .toEqual([feedback]);

    const candidateAttempt = await jsonResponse(
      await postCommand(
        reviewer,
        `/api/v1/offers/${offerId}/generation-attempts`,
        'api-generation-feedback-001',
        { mode: 'REPLAY', baseRevisionId, feedbackIds: [feedback['id']] },
      ),
      202,
    );
    const completedCandidate = await pollStatus(
      reviewer,
      `/api/v1/generation-attempts/${String(candidateAttempt['id'])}`,
      'SUCCEEDED',
    );
    candidateRevisionId = String(completedCandidate['resultingRevisionId']);
    expectUuid(candidateRevisionId);
    expect(candidateRevisionId).not.toBe(baseRevisionId);

    const comparison = await jsonResponse(
      await reviewer.get('/api/v1/revision-comparisons', {
        params: { baseRevisionId, candidateRevisionId },
      }),
      200,
    );
    expect(comparison).toMatchObject({
      baseRevisionId,
      candidateRevisionId,
      candidateStale: false,
      contentChanges: expect.any(Array),
      citationChanges: expect.any(Array),
      unsupportedDelta: 0,
    });
    expect(records(comparison['contentChanges'])).not.toHaveLength(0);
    expectSha256(comparison['comparisonHash']);
    await expectProblem(
      await reviewer.get('/api/v1/revision-comparisons', {
        params: { baseRevisionId, candidateRevisionId: UNKNOWN_ID },
      }),
      404,
      'REVISION_NOT_FOUND',
    );

    const promotion = await jsonResponse(
      await postCommand(
        reviewer,
        `/api/v1/revisions/${candidateRevisionId}/decisions`,
        'api-revision-promote-001',
        {
          outcome: 'PROMOTED',
          reason: 'The requested response target is incorporated and remains grounded.',
          expectedActiveRevisionId: baseRevisionId,
        },
      ),
      201,
    );
    expect(promotion).toMatchObject({ candidateRevisionId, outcome: 'PROMOTED' });
    const promotedOffer = await jsonResponse(await reviewer.get(`/api/v1/offers/${offerId}`), 200);
    expect(promotedOffer).toMatchObject({ activeRevisionId: candidateRevisionId, state: 'GATES_PENDING' });

    await expectProblem(
      await postCommand(
        reviewer,
        `/api/v1/revisions/${manualRevisionId}/decisions`,
        'api-revision-stale-001',
        {
          outcome: 'PROMOTED',
          reason: 'A stale candidate must not replace the active revision.',
          expectedActiveRevisionId: baseRevisionId,
        },
      ),
      409,
      'ACTIVE_REVISION_CONFLICT',
    );
    expect(await jsonResponse(await reviewer.get(`/api/v1/offers/${offerId}`), 200))
      .toMatchObject({ activeRevisionId: candidateRevisionId, state: 'GATES_PENDING' });
    expect(await jsonResponse(await reviewer.get(`/api/v1/revisions/${baseRevisionId}`), 200))
      .toMatchObject({ id: baseRevisionId, status: 'SUPERSEDED' });
  });

  await test.step('gates, independent approval, and checked exports form one revision-specific chain', async () => {
    expect(await jsonArrayResponse(
      await reviewer.get(`/api/v1/revisions/${candidateRevisionId}/gate-evaluations`),
    )).toEqual([]);
    await expectProblem(
      await reviewer.get(`/api/v1/revisions/${UNKNOWN_ID}/gate-evaluations`),
      404,
      'REVISION_NOT_FOUND',
    );

    const gatesBeforeInactiveAttempt = await jsonArrayResponse(
      await reviewer.get(`/api/v1/revisions/${candidateRevisionId}/gate-evaluations`),
    );
    await expectProblem(
      await postCommand(
        reviewer,
        `/api/v1/revisions/${baseRevisionId}/gate-evaluations`,
        'api-gates-inactive-001',
      ),
      409,
      'ACTIVE_REVISION_CONFLICT',
    );
    expect(await jsonArrayResponse(
      await reviewer.get(`/api/v1/revisions/${candidateRevisionId}/gate-evaluations`),
    )).toEqual(gatesBeforeInactiveAttempt);

    await blockOperation(request, 'GATE_EVALUATION');
    const acceptedGateResponse = await postCommand(
      reviewer,
      `/api/v1/revisions/${candidateRevisionId}/gate-evaluations`,
      'api-gates-create-001',
    );
    const acceptedGateAttempt = await jsonResponse(acceptedGateResponse, 202);
    gateAttemptId = String(acceptedGateAttempt['id']);
    expectUuid(gateAttemptId);
    expect(acceptedGateAttempt['status']).toBe('PENDING');
    const gateAttemptPath = `/api/v1/gate-evaluation-attempts/${gateAttemptId}`;
    expect(acceptedGateResponse.headers()['location']).toBe(gateAttemptPath);
    await pollStatus(reviewer, gateAttemptPath, 'RUNNING');
    await releaseOperation(request, 'GATE_EVALUATION');
    const gateAttempt = await pollStatus(reviewer, gateAttemptPath, 'SUCCEEDED');
    expectSha256(gateAttempt['inputHash']);
    expectSha256(gateAttempt['resultHash']);
    const gateResults = records(gateAttempt['results']);
    const blockingGate = findByField(gateResults, 'severity', 'BLOCKING');
    const advisoryGate = findByField(gateResults, 'severity', 'ADVISORY');
    expect(blockingGate).toMatchObject({ outcome: 'PASS', acknowledged: false });
    expect(advisoryGate).toMatchObject({ outcome: 'WARNING', acknowledged: false });

    expect(await jsonResponse(await reviewer.get(gateAttemptPath), 200)).toEqual(gateAttempt);
    await expectProblem(
      await reviewer.get(`/api/v1/gate-evaluation-attempts/${UNKNOWN_ID}`),
      404,
      'GATE_EVALUATION_NOT_FOUND',
    );

    expect(await jsonArrayResponse(
      await approver.get(`/api/v1/revisions/${candidateRevisionId}/approval-decisions`),
    )).toEqual([]);
    await expectProblem(
      await approver.get(`/api/v1/revisions/${UNKNOWN_ID}/approval-decisions`),
      404,
      'REVISION_NOT_FOUND',
    );

    await expectProblem(
      await postCommand(
        approver,
        `/api/v1/revisions/${candidateRevisionId}/approval-decisions`,
        'api-approval-unacknowledged-001',
        {
          outcome: 'APPROVED',
          reason: 'Must not bypass the advisory acknowledgement.',
          gateEvaluationAttemptId: gateAttemptId,
          expectedActiveRevisionId: candidateRevisionId,
        },
      ),
      409,
      'ADVISORY_ACKNOWLEDGEMENT_REQUIRED',
    );
    expect(await jsonArrayResponse(
      await approver.get(`/api/v1/revisions/${candidateRevisionId}/approval-decisions`),
    )).toEqual([]);

    await expectProblem(
      await postCommand(
        approver,
        `/api/v1/gate-results/${String(blockingGate['id'])}/acknowledgements`,
        'api-gate-ack-blocking-001',
        { reason: 'Blocking results cannot be acknowledged away.' },
      ),
      409,
      'GATE_NOT_ACKNOWLEDGEABLE',
    );
    const gateBeforeAcknowledgement = await jsonResponse(await approver.get(gateAttemptPath), 200);
    expect(findByField(records(gateBeforeAcknowledgement['results']), 'id', blockingGate['id'])['acknowledged'])
      .toBe(false);

    const acknowledgement = await jsonResponse(
      await postCommand(
        approver,
        `/api/v1/gate-results/${String(advisoryGate['id'])}/acknowledgements`,
        'api-gate-ack-advisory-001',
        { reason: 'Reviewed against the pinned customer requirements.' },
      ),
      201,
    );
    expect(acknowledgement).toMatchObject({
      gateResultId: advisoryGate['id'],
      reason: 'Reviewed against the pinned customer requirements.',
    });
    expect(findByField(
      records((await jsonResponse(await approver.get(gateAttemptPath), 200))['results']),
      'id',
      advisoryGate['id'],
    )['acknowledged']).toBe(true);

    const approval = await jsonResponse(
      await postCommand(
        approver,
        `/api/v1/revisions/${candidateRevisionId}/approval-decisions`,
        'api-approval-create-001',
        {
          outcome: 'APPROVED',
          reason: 'Independent review completed after all gate obligations.',
          gateEvaluationAttemptId: gateAttemptId,
          expectedActiveRevisionId: candidateRevisionId,
        },
      ),
      201,
    );
    approvalDecisionId = String(approval['id']);
    expectUuid(approvalDecisionId);
    expect(approval).toMatchObject({
      revisionId: candidateRevisionId,
      gateEvaluationAttemptId: gateAttemptId,
      outcome: 'APPROVED',
    });
    expect(await jsonArrayResponse(
      await approver.get(`/api/v1/revisions/${candidateRevisionId}/approval-decisions`),
    )).toEqual([approval]);

    expect(await jsonArrayResponse(
      await approver.get(`/api/v1/revisions/${candidateRevisionId}/export-attempts`),
    )).toEqual([]);
    await expectProblem(
      await approver.get(`/api/v1/revisions/${UNKNOWN_ID}/export-attempts`),
      404,
      'REVISION_NOT_FOUND',
    );

    await expectProblem(
      await postCommand(
        approver,
        `/api/v1/revisions/${baseRevisionId}/export-attempts`,
        'api-export-ineligible-001',
        { approvalDecisionId, expectedActiveRevisionId: baseRevisionId },
      ),
      409,
      'ACTIVE_REVISION_CONFLICT',
    );
    expect(await jsonArrayResponse(
      await approver.get(`/api/v1/revisions/${candidateRevisionId}/export-attempts`),
    )).toEqual([]);

    const acceptedExportResponse = await postCommand(
      approver,
      `/api/v1/revisions/${candidateRevisionId}/export-attempts`,
      'api-export-create-001',
      { approvalDecisionId, expectedActiveRevisionId: candidateRevisionId },
    );
    const acceptedExport = await jsonResponse(acceptedExportResponse, 202);
    exportAttemptId = String(acceptedExport['id']);
    expectUuid(exportAttemptId);
    expect(acceptedExport).toMatchObject({
      revisionId: candidateRevisionId,
      approvalDecisionId,
      status: 'PENDING',
      assets: [],
    });
    expectSha256(acceptedExport['renderPayloadHash']);

    const exportPath = `/api/v1/export-attempts/${exportAttemptId}`;
    expect(acceptedExportResponse.headers()['location']).toBe(exportPath);
    const completedExport = await pollStatus(approver, exportPath, 'SUCCEEDED', 30_000);
    expect(completedExport).toMatchObject({
      id: exportAttemptId,
      revisionId: candidateRevisionId,
      approvalDecisionId,
      status: 'SUCCEEDED',
      failureCode: null,
    });
    const assets = records(completedExport['assets']);
    expect(assets.map((asset) => asset['kind']).sort())
      .toEqual(['DOCX', 'TRACEABILITY_MANIFEST', 'XLSX']);
    expect(assets.every((asset) => asset['status'] === 'AVAILABLE')).toBe(true);

    expect(await jsonResponse(await approver.get(exportPath), 200)).toEqual(completedExport);
    await expectProblem(
      await approver.get(`/api/v1/export-attempts/${UNKNOWN_ID}`),
      404,
      'EXPORT_ATTEMPT_NOT_FOUND',
    );
    expect(await jsonArrayResponse(
      await approver.get(`/api/v1/revisions/${candidateRevisionId}/export-attempts`),
    )).toEqual([completedExport]);

    for (const asset of assets) {
      expectUuid(asset['id']);
      expectSha256(asset['sha256']);
      const download = await approver.get(`/api/v1/export-assets/${String(asset['id'])}/content`);
      expect(download.status()).toBe(200);
      const bytes = await download.body();
      expect(bytes.length).toBe(Number(asset['sizeBytes']));
      expect(download.headers()['x-content-sha256']).toBe(asset['sha256']);
      expect(sha256(bytes)).toBe(asset['sha256']);
    }
    await expectProblem(
      await approver.get(`/api/v1/export-assets/${UNKNOWN_ID}/content`),
      404,
      'EXPORT_ASSET_NOT_FOUND',
    );

    expect(await jsonResponse(await approver.get(`/api/v1/offers/${offerId}`), 200))
      .toMatchObject({ activeRevisionId: candidateRevisionId, state: 'COMPLETE' });
  });

  await test.step('trace and audit retain the complete chain and every correlated rejection', async () => {
    const trace = await jsonResponse(await reviewer.get(`/api/v1/offers/${offerId}/trace`), 200);
    expect(trace).toMatchObject({
      offerId,
      streamVersion: expect.objectContaining({ id: createdStreamVersionId, status: 'RETIRED' }),
    });
    expect(records(trace['sourceVersions'])).toHaveLength(3);
    expect(records(trace['generationAttempts'])).toHaveLength(2);
    expect(records(trace['revisions'])).toHaveLength(3);
    expect(records(trace['feedback'])).toHaveLength(1);
    expect(records(trace['revisionDecisions'])).toHaveLength(1);
    expect(records(trace['gateEvaluations'])).toHaveLength(1);
    expect(records(trace['approvalDecisions'])).toHaveLength(1);
    expect(records(trace['exportAttempts'])).toHaveLength(1);
    expect(findByField(records(trace['exportAttempts']), 'id', exportAttemptId)['status']).toBe('SUCCEEDED');
    await expectProblem(
      await reviewer.get(`/api/v1/offers/${UNKNOWN_ID}/trace`),
      404,
      'OFFER_NOT_FOUND',
    );

    const audit = await jsonArrayResponse(await admin.get('/api/v1/audit-events', { params: { offerId } }));
    expect(audit.length).toBeGreaterThan(10);
    for (const event of audit) {
      expectUuid(event['id']);
      expectUuid(event['correlationId']);
      expectSha256(event['eventHash']);
      expect(event['actorType']).toMatch(/^(USER|SYSTEM_PROCESS)$/);
      expect(event['outcome']).toMatch(/^(SUCCEEDED|REJECTED|FAILED)$/);
    }
    const generationCompletion = findByField(audit, 'action', 'COMPLETE_GENERATION_ATTEMPT');
    expect(generationCompletion).toMatchObject({
      actorType: 'SYSTEM_PROCESS',
      initiatingActorId: '00000000-0000-0000-0000-000000000101',
    });
    const exportCompletion = findByField(audit, 'action', 'COMPLETE_EXPORT_ATTEMPT');
    expect(exportCompletion).toMatchObject({
      actorType: 'SYSTEM_PROCESS',
      initiatingActorId: '00000000-0000-0000-0000-000000000103',
    });
    await expectProblem(await author.get('/api/v1/audit-events'), 403, 'AUDIT_SCOPE_REQUIRED');

    const auditAgain = await jsonArrayResponse(await admin.get('/api/v1/audit-events', { params: { offerId } }));
    expect(auditAgain).toEqual(audit);
  });
});
