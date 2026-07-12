import { createHash } from 'node:crypto';

import {
  expect,
  type APIRequestContext,
  type APIResponse,
} from '@playwright/test';

export type JsonRecord = Record<string, unknown>;

export const SEEDED = {
  streamVersionId: '10000000-0000-0000-0000-000000000001',
  policyVersionId: '10000000-0000-0000-0000-000000000011',
  replayPackageVersionId: '10000000-0000-0000-0000-000000000012',
  docxTemplateVersionId: '10000000-0000-0000-0000-000000000013',
  xlsxTemplateVersionId: '10000000-0000-0000-0000-000000000014',
} as const;

export const UNKNOWN_ID = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const SHA256_PATTERN = /^[a-f0-9]{64}$/;

export function commandHeaders(idempotencyKey: string): Record<string, string> {
  return { 'Idempotency-Key': idempotencyKey };
}

export async function jsonResponse(
  response: APIResponse,
  expectedStatus: number,
): Promise<JsonRecord> {
  expect(response.status(), await response.text()).toBe(expectedStatus);
  expect(response.headers()['content-type']).toContain('application/json');
  return response.json() as Promise<JsonRecord>;
}

export async function jsonArrayResponse(
  response: APIResponse,
  expectedStatus = 200,
): Promise<JsonRecord[]> {
  expect(response.status(), await response.text()).toBe(expectedStatus);
  expect(response.headers()['content-type']).toContain('application/json');
  const body = await response.json();
  expect(Array.isArray(body)).toBe(true);
  return body as JsonRecord[];
}

export async function expectProblem(
  response: APIResponse,
  expectedStatus: number | readonly number[],
  expectedCode?: string,
): Promise<JsonRecord> {
  const statuses = Array.isArray(expectedStatus) ? expectedStatus : [expectedStatus];
  expect(statuses, await response.text()).toContain(response.status());
  expect(response.headers()['content-type']).toContain('application/problem+json');

  const problem = await response.json() as JsonRecord;
  expect(problem).toMatchObject({
    type: expect.stringMatching(/^urn:elcathon:problem:/),
    title: expect.any(String),
    status: response.status(),
    code: expect.any(String),
    correlationId: expect.stringMatching(UUID_PATTERN),
  });
  if (expectedCode) expect(problem['code']).toBe(expectedCode);
  expect(response.headers()['x-correlation-id']).toBe(problem['correlationId']);
  return problem;
}

export async function resetApi(request: APIRequestContext): Promise<void> {
  const response = await request.post('/api/test-support/reset', {
    data: { fixedInstant: '2026-07-10T10:00:00Z' },
  });
  expect(response.status()).toBe(204);
}

export async function failNext(
  request: APIRequestContext,
  operation: string,
  code: string,
): Promise<void> {
  const response = await request.post('/api/test-support/faults', {
    data: { operation, times: 1, code },
  });
  expect(response.status()).toBe(204);
}

export async function blockOperation(request: APIRequestContext, operation: string): Promise<void> {
  const response = await request.put(`/api/test-support/barriers/${operation}`);
  expect(response.status()).toBe(204);
}

export async function releaseOperation(request: APIRequestContext, operation: string): Promise<void> {
  const response = await request.post(`/api/test-support/barriers/${operation}/release`);
  expect(response.status()).toBe(204);
}

export async function operationCounters(request: APIRequestContext): Promise<Record<string, number>> {
  const response = await request.get('/api/test-support/counters');
  const body = await jsonResponse(response, 200);
  return Object.fromEntries(Object.entries(body).map(([key, value]) => [key, Number(value)]));
}

export async function pollStatus(
  request: APIRequestContext,
  path: string,
  expectedStatus: string,
  timeout = 15_000,
): Promise<JsonRecord> {
  let latest: JsonRecord | undefined;
  await expect.poll(async () => {
    latest = await jsonResponse(await request.get(path), 200);
    const status = String(latest['status']);
    if (status === 'FAILED' && expectedStatus !== 'FAILED') {
      throw new Error(`Operation failed while waiting for ${expectedStatus}: ${JSON.stringify(latest)}`);
    }
    return status;
  }, {
    message: `waiting for ${path} to reach ${expectedStatus}`,
    timeout,
    intervals: [20, 50, 100, 200],
  }).toBe(expectedStatus);
  return latest!;
}

export function sha256(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

export function expectUuid(value: unknown): asserts value is string {
  expect(value).toEqual(expect.stringMatching(UUID_PATTERN));
}

export function expectSha256(value: unknown): asserts value is string {
  expect(value).toEqual(expect.stringMatching(SHA256_PATTERN));
}

export function expectNoSecretFields(value: unknown): void {
  const serialized = JSON.stringify(value).toLowerCase();
  for (const forbidden of ['apikey', 'api_key', 'access_token', 'authorization', 'credential', 'secret']) {
    expect(serialized).not.toContain(forbidden);
  }
}

export function findByField(
  values: JsonRecord[],
  field: string,
  expected: unknown,
): JsonRecord {
  const found = values.find((value) => value[field] === expected);
  expect(found, `expected ${field}=${String(expected)} in ${JSON.stringify(values)}`).toBeDefined();
  return found!;
}

export function streamDefinition(name: string, expectedDraftRevision: number): JsonRecord {
  return {
    name,
    description: 'Deterministic public API contract stream',
    generationPolicyVersionId: SEEDED.policyVersionId,
    replayPackageVersionId: SEEDED.replayPackageVersionId,
    inputs: [{
      key: 'requirements',
      name: 'Customer requirements',
      required: true,
      acceptedMediaTypes: ['text/plain'],
      maxSizeBytes: 1_048_576,
    }],
    deliverables: [
      { key: 'web_offer', kind: 'WEB_OFFER', required: true },
      {
        key: 'offer_docx',
        kind: 'DOCX',
        required: true,
        templateVersionId: SEEDED.docxTemplateVersionId,
      },
      {
        key: 'pricing_xlsx',
        kind: 'XLSX',
        required: true,
        templateVersionId: SEEDED.xlsxTemplateVersionId,
      },
      { key: 'traceability_manifest', kind: 'TRACEABILITY_MANIFEST', required: true },
    ],
    gates: [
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
    ],
    expectedDraftRevision,
  };
}
