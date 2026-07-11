import type { Page, Request, Route } from '@playwright/test';

import type { components } from '../../../packages/api-client/src/schema';

type Schemas = components['schemas'];
type Role = Schemas['Role'];

export const OFFER_ID = '00000000-0000-4000-8000-000000000101';
export const STREAM_VERSION_ID = '00000000-0000-4000-8000-000000000201';
export const REVISION_ID = '00000000-0000-4000-8000-000000000301';
export const CANDIDATE_ID = '00000000-0000-4000-8000-000000000302';
export const GATE_ATTEMPT_ID = '00000000-0000-4000-8000-000000000401';
export const APPROVAL_ID = '00000000-0000-4000-8000-000000000501';
export const EXPORT_ATTEMPT_ID = '00000000-0000-4000-8000-000000000601';
export const CORRELATION_ID = '00000000-0000-4000-8000-000000000701';

const NOW = '2026-07-10T10:00:00Z';
const SHA = 'a'.repeat(64);

const RUNTIME_OPTION: Schemas['AiRuntimeOption'] = {
  presetKey: 'spring-profile-default',
  presetVersion: 1,
  displayName: 'Application default (e2e)',
  provider: 'test',
  model: 'fixture-model-v1',
  adapterVersion: 'spring-profile-v1',
  default: true,
  available: true,
  parameterDefinitions: [
    { key: 'temperature', displayName: 'Creativity', valueType: 'NUMBER', required: false, defaultValue: 0.2, minimum: 0, maximum: 2 },
    { key: 'maxTokens', displayName: 'Maximum response length', valueType: 'INTEGER', required: false, defaultValue: 2048, minimum: 256, maximum: 8192 },
    { key: 'timeoutSeconds', displayName: 'Timeout', valueType: 'INTEGER', required: false, defaultValue: 120, minimum: 1, maximum: 600 },
  ],
};

const RUNTIME: Schemas['GenerationRuntimeConfiguration'] = {
  presetKey: RUNTIME_OPTION.presetKey,
  presetVersion: RUNTIME_OPTION.presetVersion,
  displayName: RUNTIME_OPTION.displayName,
  provider: RUNTIME_OPTION.provider,
  model: RUNTIME_OPTION.model,
  parameters: { temperature: 0.2, maxTokens: 2048, timeoutSeconds: 120 },
  adapterVersion: RUNTIME_OPTION.adapterVersion,
  configurationHash: SHA,
};

const actorProfiles: Record<string, { id: string; displayName: string; roles: Role[] }> = {
  'author.alex': {
    id: '00000000-0000-4000-8000-000000000011',
    displayName: 'Alex Author',
    roles: ['AUTHOR'],
  },
  'reviewer.riley': {
    id: '00000000-0000-4000-8000-000000000012',
    displayName: 'Riley Reviewer',
    roles: ['REVIEWER'],
  },
  'approver.morgan': {
    id: '00000000-0000-4000-8000-000000000013',
    displayName: 'Morgan Approver',
    roles: ['APPROVER'],
  },
  'admin.sam': {
    id: '00000000-0000-4000-8000-000000000014',
    displayName: 'Sam Admin',
    roles: ['ADMIN'],
  },
  'multi.taylor': {
    id: '00000000-0000-4000-8000-000000000015',
    displayName: 'Taylor Multi-role',
    roles: ['AUTHOR', 'REVIEWER', 'APPROVER', 'ADMIN'],
  },
};

const STREAM_SUMMARY: Schemas['StreamSummary'] = {
  streamKey: 'light_maintenance_response',
  name: 'Light maintenance response',
  description: 'Governed response offer',
  versionId: STREAM_VERSION_ID,
  versionNumber: 1,
  definitionHash: SHA,
};

const STREAM_VERSION: Schemas['StreamVersion'] = {
  id: STREAM_VERSION_ID,
  streamKey: STREAM_SUMMARY.streamKey,
  name: STREAM_SUMMARY.name,
  description: STREAM_SUMMARY.description,
  versionNumber: 1,
  status: 'PUBLISHED',
  definitionHash: SHA,
  generationPolicyVersionId: '00000000-0000-4000-8000-000000000211',
  replayPackageVersionId: '00000000-0000-4000-8000-000000000212',
  inputs: [
    {
      key: 'requirements',
      name: 'Requirements',
      required: true,
      acceptedMediaTypes: ['text/plain', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
      maxSizeBytes: 5_000_000,
    },
    {
      key: 'pricing',
      name: 'Pricing',
      required: true,
      acceptedMediaTypes: ['text/csv', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
      maxSizeBytes: 5_000_000,
    },
  ],
  deliverables: [
    { key: 'web', kind: 'WEB_OFFER', required: true },
    { key: 'docx', kind: 'DOCX', required: true },
    { key: 'xlsx', kind: 'XLSX', required: true },
    { key: 'manifest', kind: 'TRACEABILITY_MANIFEST', required: true },
  ],
  gates: [
    { key: 'citations', name: 'Citation coverage', severity: 'BLOCKING', ruleType: 'citation', ruleConfig: {} },
  ],
  publishedAt: NOW,
};

const DRAFT_STREAM_VERSION: Schemas['StreamVersion'] = {
  ...STREAM_VERSION,
  name: 'Light maintenance response draft',
  status: 'DRAFT',
  definitionHash: null,
  draftRevision: 0,
  schemaVersion: 2,
  canonicalFields: [{
    key: 'executive_summary',
    label: 'Executive summary',
    dataType: 'TEXT',
    required: true,
    sourcePolicy: 'SOURCE_REQUIRED',
  }],
  templates: [],
  templateBindings: [],
  calculations: [],
  webView: {
    key: 'offer',
    name: 'Offer',
    sections: [{
      key: 'summary',
      title: 'Executive summary',
      componentType: 'RICH_TEXT',
      fieldKeys: ['executive_summary'],
      displayOrder: 0,
    }],
  },
  generationRuntime: RUNTIME,
  publishedAt: null,
};

const BLANK_STREAM_VERSION: Schemas['StreamVersion'] = {
  ...DRAFT_STREAM_VERSION,
  name: '',
  description: '',
  generationPolicyVersionId: null,
  replayPackageVersionId: null,
  inputs: [],
  deliverables: [],
  gates: [],
  canonicalFields: [],
  webView: { key: 'offer', name: 'Offer', sections: [] },
};

const OFFER: Schemas['Offer'] = {
  id: OFFER_ID,
  reference: 'OFF-2026-0001',
  title: 'Mauritius maintenance response',
  streamVersionId: STREAM_VERSION_ID,
  streamKey: STREAM_SUMMARY.streamKey,
  streamVersionNumber: 1,
  state: 'READY_TO_GENERATE',
  activeRevisionId: REVISION_ID,
  lockVersion: 3,
  createdAt: NOW,
  createdBy: actorProfiles['author.alex'].id,
};

function offerDashboard(offer: Schemas['Offer'], empty: boolean): Schemas['OfferDashboard'] {
  return {
    offer,
    progress: [
      { key: 'SOURCES', label: 'Source files', status: empty ? 'NOT_STARTED' : 'COMPLETE' },
      { key: 'GENERATION', label: 'Generation', status: empty ? 'NOT_STARTED' : 'COMPLETE' },
      { key: 'REVIEW', label: 'Review', status: empty ? 'NOT_STARTED' : 'IN_PROGRESS' },
      { key: 'GATES', label: 'Checks', status: 'NOT_STARTED' },
      { key: 'APPROVAL', label: 'Approval', status: 'NOT_STARTED' },
      { key: 'EXPORT', label: 'Export', status: 'NOT_STARTED' },
    ],
    sources: { required: 2, ready: empty ? 0 : 2, processing: 0, failed: 0 },
    revisions: {
      total: empty ? 0 : 1,
      candidates: 0,
      activeRevisionId: empty ? null : REVISION_ID,
      activeRevisionNumber: empty ? null : 1,
      unsupportedCount: empty ? null : 0,
    },
    feedback: { total: 0, blocking: 0 },
    gates: { latestAttemptId: null, blockingFailures: 0, advisoryWarnings: 0, eligibleForApproval: false },
    approval: { status: 'NOT_READY', decisionId: null, decidedAt: null },
    exports: { status: 'NOT_READY', latestAttemptId: null, requiredAssets: 3, availableAssets: 0, failedAssets: 0 },
    recentActivity: empty ? [] : [{
      id: REVISION_ID,
      kind: 'REVISION',
      label: 'Revision 1 created',
      actorDisplayName: 'Alex Author',
      occurredAt: NOW,
    }],
    nextAction: {
      key: empty ? 'ADD_SOURCES' : 'REVIEW',
      label: empty ? 'Add source files' : 'Review active offer',
      href: empty ? `/offers/${OFFER_ID}/sources` : `/offers/${OFFER_ID}/workspace`,
      allowedRoles: empty ? ['AUTHOR'] : ['AUTHOR', 'REVIEWER'],
    },
    views: [
      { key: 'OVERVIEW', label: 'Overview', href: `/offers/${OFFER_ID}/overview`, visible: true },
      { key: 'OFFER', label: 'Offer', href: `/offers/${OFFER_ID}/workspace`, visible: true },
      { key: 'SOURCES', label: 'Sources', href: `/offers/${OFFER_ID}/sources`, visible: true },
      { key: 'REVIEW', label: 'Review', href: `/offers/${OFFER_ID}/workspace`, visible: true },
      { key: 'CHECKS', label: 'Checks', href: `/offers/${OFFER_ID}/governance`, visible: true },
      { key: 'EXPORTS', label: 'Exports', href: `/offers/${OFFER_ID}/exports`, visible: true },
      { key: 'TRACE', label: 'Trace', href: `/offers/${OFFER_ID}/trace`, visible: true },
    ],
  };
}

const REVISION: Schemas['Revision'] = {
  id: REVISION_ID,
  offerId: OFFER_ID,
  parentRevisionId: null,
  revisionNumber: 1,
  origin: 'GENERATION',
  status: 'ACTIVE',
  contentHash: SHA,
  unsupportedCount: 0,
  createdAt: NOW,
  createdBy: actorProfiles['author.alex'].id,
  schemaVersion: 1,
  normalizedContent: { title: 'Maintenance response' },
  contentUnits: [
    {
      id: '00000000-0000-4000-8000-000000000311',
      stableKey: 'executive-summary',
      unitType: 'paragraph',
      content: { text: 'A source-backed response.' },
      supportStatus: 'SUPPORTED',
      citations: [],
    },
  ],
};

const EMPTY_REVISION: Schemas['Revision'] = {
  ...REVISION,
  origin: 'MANUAL',
  unsupportedCount: 0,
  normalizedContent: {},
  contentUnits: [],
};

const FAILED_SOURCE: Schemas['SourceVersion'] = {
  id: '00000000-0000-4000-8000-000000000321',
  sourceResourceId: '00000000-0000-4000-8000-000000000322',
  versionNumber: 1,
  inputDefinitionKey: 'requirements',
  logicalName: 'requirements.txt',
  fileName: 'requirements.txt',
  mediaType: 'text/plain',
  sizeBytes: 128,
  sha256: SHA,
  status: 'FAILED',
  failureCode: 'EXTRACTION_FAILED',
  failureMessage: 'Extractor could not read requirements.txt.',
  createdAt: NOW,
};

const GATE_ATTEMPT: Schemas['GateEvaluationAttempt'] = {
  id: GATE_ATTEMPT_ID,
  revisionId: REVISION_ID,
  status: 'SUCCEEDED',
  inputHash: SHA,
  resultHash: SHA,
  results: [],
  initiatedBy: actorProfiles['reviewer.riley'].id,
  createdAt: NOW,
  completedAt: NOW,
};

const APPROVAL: Schemas['ApprovalDecision'] = {
  id: APPROVAL_ID,
  revisionId: REVISION_ID,
  gateEvaluationAttemptId: GATE_ATTEMPT_ID,
  outcome: 'APPROVED',
  reason: 'Independent approval',
  decidedAt: NOW,
  decidedBy: actorProfiles['approver.morgan'].id,
};

const PARTIAL_EXPORT: Schemas['ExportAttempt'] = {
  id: EXPORT_ATTEMPT_ID,
  revisionId: REVISION_ID,
  approvalDecisionId: APPROVAL_ID,
  status: 'FAILED',
  renderPayloadHash: SHA,
  failureCode: 'XLSX_RENDER_FAILED',
  failureMessage: 'XLSX rendering failed after the DOCX asset was stored.',
  initiatedBy: actorProfiles['approver.morgan'].id,
  createdAt: NOW,
  completedAt: NOW,
  assets: [
    {
      id: '00000000-0000-4000-8000-000000000611',
      kind: 'DOCX',
      status: 'AVAILABLE',
      fileName: 'offer.docx',
      mediaType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      sizeBytes: 1024,
      sha256: SHA,
      rendererVersion: 'fixture-1',
    },
    {
      id: '00000000-0000-4000-8000-000000000612',
      kind: 'XLSX',
      status: 'FAILED',
      failureCode: 'XLSX_RENDER_FAILED',
      failureMessage: 'The renderer rejected the pricing workbook.',
    },
    {
      id: '00000000-0000-4000-8000-000000000613',
      kind: 'TRACEABILITY_MANIFEST',
      status: 'PENDING',
    },
  ],
};

export type RouteView =
  | 'default'
  | 'empty'
  | 'approved-empty'
  | 'blank-stream-version'
  | 'source-failure'
  | 'partial-export';

type RequestRule = {
  path: RegExp;
  method?: string;
};

type FailureRule = RequestRule & {
  status?: number;
  detail?: string;
  code?: string;
  violations?: Array<{ field: string; message: string }>;
  always?: boolean;
};

type DelayRule = RequestRule & {
  after?: number;
  maxMs?: number;
};

export type RouteApiOptions = {
  actor?: string;
  view?: RouteView;
  deny?: RequestRule;
  failure?: FailureRule;
  delay?: DelayRule;
};

export type RouteApiHarness = {
  requests: Request[];
  releaseDelay: () => void;
  assertNoUnhandled: () => void;
};

export async function installRouteApi(page: Page, options: RouteApiOptions = {}): Promise<RouteApiHarness> {
  const actor = options.actor ?? 'author.alex';
  const requests: Request[] = [];
  const unhandled: string[] = [];
  let failureMatches = 0;
  let delayMatches = 0;
  let releaseDelay: () => void = () => {};
  const delayGate = new Promise<void>((resolve) => {
    releaseDelay = () => resolve();
  });

  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    requests.push(request);

    if (matchesRule(request, options.delay)) {
      const matchIndex = delayMatches;
      delayMatches += 1;
      if (matchIndex === (options.delay?.after ?? 0)) {
        await boundedGate(delayGate, options.delay?.maxMs ?? 2_000);
      }
    }

    if (matchesRule(request, options.deny)) {
      await fulfillProblem(route, 403, 'ACCESS_DENIED', 'This actor is not authorized to view this evidence.');
      return;
    }

    if (matchesRule(request, options.failure) && (options.failure?.always || failureMatches === 0)) {
      failureMatches += 1;
      await fulfillProblem(
        route,
        options.failure?.status ?? 503,
        options.failure?.code ?? 'TEMPORARY_FAILURE',
        options.failure?.detail ?? 'The requested operation is temporarily unavailable.',
        options.failure?.violations,
      );
      return;
    }

    const requestActor = request.headers()['x-test-actor'] ?? actor;
    const response = responseFor(method, url.pathname, requestActor, options.view ?? 'default');
    if (!response) {
      unhandled.push(`${method} ${url.pathname}`);
      await fulfillProblem(route, 501, 'UNHANDLED_TEST_REQUEST', `No deterministic response exists for ${method} ${url.pathname}.`);
      return;
    }

    await route.fulfill({
      status: response.status,
      contentType: response.contentType ?? 'application/json',
      headers: { 'X-Correlation-ID': CORRELATION_ID, ...response.headers },
      body: typeof response.body === 'string' ? response.body : JSON.stringify(response.body),
    });
  });

  return {
    requests,
    releaseDelay,
    assertNoUnhandled: () => {
      if (unhandled.length) throw new Error(`Unhandled route-state API requests: ${unhandled.join(', ')}`);
    },
  };
}

function matchesRule(request: Request, rule?: RequestRule): boolean {
  if (!rule) return false;
  if (rule.method && request.method() !== rule.method) return false;
  return rule.path.test(new URL(request.url()).pathname);
}

async function boundedGate(gate: Promise<void>, maxMs: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      gate,
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, maxMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function fulfillProblem(
  route: Route,
  status: number,
  code: string,
  detail: string,
  violations: Array<{ field: string; message: string }> = [],
): Promise<void> {
  const body: Schemas['Problem'] = {
    type: `https://elcathon.local/problems/${code.toLowerCase()}`,
    title: status === 403 ? 'Access denied' : status === 422 ? 'Validation failed' : 'Service unavailable',
    status,
    code,
    detail,
    correlationId: CORRELATION_ID,
    recovery: status === 403 ? 'Return to a page available to your role.' : 'Retry the operation without changing its inputs.',
    violations,
  };
  await route.fulfill({
    status,
    contentType: 'application/problem+json',
    headers: { 'X-Correlation-ID': CORRELATION_ID },
    body: JSON.stringify(body),
  });
}

type MockResponse = {
  status: number;
  body: unknown;
  contentType?: string;
  headers?: Record<string, string>;
};

function responseFor(method: string, path: string, actorSubject: string, view: RouteView): MockResponse | null {
  const profile = actorProfiles[actorSubject] ?? actorProfiles['author.alex'];
  const offer = ['approved-empty', 'partial-export'].includes(view)
    ? { ...OFFER, state: 'APPROVED' as const }
    : OFFER;

  if (method === 'GET' && path === '/api/v1/session') {
    const session: Schemas['Session'] = {
      actor: { id: profile.id, subject: actorSubject, displayName: profile.displayName },
      roles: profile.roles,
    };
    return ok(session);
  }
  if (method === 'GET' && path === '/api/v1/streams') {
    return ok(view === 'empty' ? [] : [STREAM_SUMMARY]);
  }
  if (method === 'GET' && /^\/api\/v1\/streams\/[^/]+\/versions\/\d+$/.test(path)) {
    return ok(STREAM_VERSION);
  }
  if (method === 'GET' && path === '/api/v1/admin/streams') {
    if (view === 'empty') return ok([]);
    if (view === 'blank-stream-version') return ok([BLANK_STREAM_VERSION]);
    return ok([DRAFT_STREAM_VERSION, STREAM_VERSION]);
  }
  if (method === 'POST' && path === '/api/v1/admin/streams') return created(DRAFT_STREAM_VERSION);
  if (method === 'GET' && path === '/api/v1/admin/ai-runtime-options') return ok([RUNTIME_OPTION]);
  if (method === 'GET' && /^\/api\/v1\/admin\/stream-versions\/[^/]+\/configuration-proposals$/.test(path)) {
    return ok([]);
  }
  if (method === 'POST' && /^\/api\/v1\/admin\/stream-versions\/[^/]+\/validations$/.test(path)) {
    const blank = view === 'blank-stream-version';
    const version = blank ? BLANK_STREAM_VERSION : DRAFT_STREAM_VERSION;
    const snapshot: Schemas['StreamVersionValidationSnapshot'] = {
      id: '00000000-0000-4000-8000-000000000801',
      streamVersionId: version.id,
      draftRevision: version.draftRevision ?? 0,
      valid: !blank,
      configurationHash: SHA,
      groups: blank ? [{
        step: 'overview',
        issues: [{ field: 'name', code: 'REQUIRED', message: 'Enter a stream name.' }],
      }] : [],
      validatedBy: profile.id,
      validatedAt: NOW,
    };
    return created(snapshot);
  }
  if (method === 'PUT' && /^\/api\/v1\/admin\/stream-versions\/[^/]+$/.test(path)) return ok(DRAFT_STREAM_VERSION);
  if (method === 'POST' && /^\/api\/v1\/admin\/stream-versions\/[^/]+\/(publish|retire)$/.test(path)) return ok(STREAM_VERSION);

  if (method === 'GET' && path === '/api/v1/offers') return ok(view === 'empty' ? [] : [offer]);
  if (method === 'POST' && path === '/api/v1/offers') return created({ ...OFFER, activeRevisionId: null, state: 'DRAFT' });
  if (method === 'GET' && /^\/api\/v1\/offers\/[^/]+\/dashboard$/.test(path)) {
    const dashboardOffer = view === 'empty'
      ? { ...offer, activeRevisionId: null, state: 'DRAFT' as const }
      : offer;
    return ok(offerDashboard(dashboardOffer, view === 'empty'));
  }
  if (method === 'GET' && /^\/api\/v1\/offers\/[^/]+$/.test(path)) {
    if (view === 'empty') return ok({ ...offer, activeRevisionId: null, state: 'READY_TO_GENERATE' });
    return ok(offer);
  }
  if (method === 'GET' && /^\/api\/v1\/offers\/[^/]+\/source-versions$/.test(path)) {
    return ok(view === 'source-failure' ? [FAILED_SOURCE] : []);
  }
  if (method === 'POST' && /^\/api\/v1\/offers\/[^/]+\/source-versions$/.test(path)) return accepted(FAILED_SOURCE);
  if (method === 'GET' && /^\/api\/v1\/source-versions\/[^/]+$/.test(path)) return ok(FAILED_SOURCE);

  if (method === 'GET' && /^\/api\/v1\/offers\/[^/]+\/generation-attempts$/.test(path)) return ok([]);
  if (method === 'GET' && /^\/api\/v1\/generation-attempts\/[^/]+$/.test(path)) {
    return ok({
      id: '00000000-0000-4000-8000-000000000331',
      offerId: OFFER_ID,
      mode: 'REPLAY',
      status: 'SUCCEEDED',
      generationPolicyVersionId: STREAM_VERSION.generationPolicyVersionId!,
      generationRuntime: RUNTIME,
      retrievalSnapshotId: '00000000-0000-4000-8000-000000000332',
      retrievalSnapshot: {
        id: '00000000-0000-4000-8000-000000000332',
        offerId: OFFER_ID,
        generationPolicyVersionId: STREAM_VERSION.generationPolicyVersionId!,
        queryHash: SHA,
        inputHash: SHA,
        snapshotHash: SHA,
        embeddingModelKey: 'elcathon-hash-embedding-v1',
        sourceVersionIds: [FAILED_SOURCE.id],
        configuration: {
          algorithmKey: 'HASHED_TOKEN_COSINE_V1',
          distanceMetric: 'COSINE',
          searchMode: 'EXACT_SOURCE_SCOPE',
          maxResults: 12,
          embeddingModelKey: 'elcathon-hash-embedding-v1',
          embeddingDimensions: 64,
        },
        items: [{
          id: '00000000-0000-4000-8000-000000000333',
          sourceChunkId: '00000000-0000-4000-8000-000000000334',
          sourceVersionId: FAILED_SOURCE.id,
          sourceSha256: SHA,
          ordinal: 0,
          rank: 1,
          similarity: 0.75,
          selectionReason: 'COSINE_SIMILARITY',
          text: 'Source-backed maintenance requirement.',
          excerpt: 'Source-backed maintenance requirement.',
          locator: { kind: 'line', start: 1, end: 1 },
          chunkHash: SHA,
        }],
        createdAt: NOW,
      },
      replayPackageVersionId: STREAM_VERSION.replayPackageVersionId,
      inputHash: SHA,
      outputHash: SHA,
      resultingRevisionId: REVISION_ID,
      initiatedBy: actorProfiles['author.alex'].id,
      createdAt: NOW,
      completedAt: NOW,
    } satisfies Schemas['GenerationAttempt']);
  }
  if (method === 'GET' && /^\/api\/v1\/offers\/[^/]+\/revisions$/.test(path)) return ok([]);
  if (method === 'GET' && /^\/api\/v1\/revisions\/[^/]+$/.test(path)) return ok(view === 'empty' ? EMPTY_REVISION : REVISION);
  if (method === 'GET' && /^\/api\/v1\/revisions\/[^/]+\/feedback$/.test(path)) return ok([]);

  if (method === 'GET' && path === '/api/v1/revision-comparisons') {
    const comparison: Schemas['RevisionComparison'] & {
      candidateGenerationAttemptId: null;
      executionMode: null;
    } = {
      baseRevisionId: REVISION_ID,
      candidateRevisionId: CANDIDATE_ID,
      candidateGenerationAttemptId: null,
      executionMode: null,
      candidateStale: false,
      contentChanges: view === 'empty' ? [] : [{ field: 'summary', outcome: 'changed' }],
      citationChanges: [],
      unsupportedDelta: 0,
      gateImpactChanges: [],
      comparisonHash: SHA,
    };
    return ok(comparison);
  }
  if (method === 'POST' && /^\/api\/v1\/revisions\/[^/]+\/decisions$/.test(path)) {
    return created({
      id: '00000000-0000-4000-8000-000000000341',
      candidateRevisionId: CANDIDATE_ID,
      outcome: 'PROMOTED',
      reason: 'Fixture decision',
      decidedAt: NOW,
      decidedBy: actorProfiles['reviewer.riley'].id,
    } satisfies Schemas['RevisionDecision']);
  }

  if (method === 'GET' && /^\/api\/v1\/revisions\/[^/]+\/gate-evaluations$/.test(path)) return ok([]);
  if (method === 'POST' && /^\/api\/v1\/revisions\/[^/]+\/gate-evaluations$/.test(path)) return accepted(GATE_ATTEMPT);
  if (method === 'GET' && /^\/api\/v1\/gate-evaluation-attempts\/[^/]+$/.test(path)) return ok(GATE_ATTEMPT);
  if (method === 'GET' && /^\/api\/v1\/revisions\/[^/]+\/approval-decisions$/.test(path)) {
    return ok(['approved-empty', 'partial-export'].includes(view) ? [APPROVAL] : []);
  }
  if (method === 'GET' && /^\/api\/v1\/revisions\/[^/]+\/export-attempts$/.test(path)) {
    return ok(view === 'partial-export' ? [PARTIAL_EXPORT] : []);
  }
  if (method === 'GET' && /^\/api\/v1\/export-attempts\/[^/]+$/.test(path)) return ok(PARTIAL_EXPORT);

  if (method === 'GET' && /^\/api\/v1\/offers\/[^/]+\/trace$/.test(path)) {
    const trace: Schemas['OfferTrace'] & {
      activeRevisionId: string;
      currentExportAttempt: null;
    } = {
      offerId: OFFER_ID,
      activeRevisionId: REVISION_ID,
      currentExportAttempt: null,
      streamVersion: STREAM_VERSION,
      sourceVersions: [],
      generationAttempts: [],
      revisions: [],
      feedback: [],
      revisionDecisions: [],
      gateEvaluations: [],
      approvalDecisions: [],
      exportAttempts: [],
    };
    return ok(trace);
  }

  if (method === 'GET' && path === '/api/v1/admin/users') return ok(view === 'empty' ? [] : users());
  if (method === 'GET' && path === '/api/v1/admin/role-assignments') return ok([]);
  if (method === 'GET' && path === '/api/v1/audit-events') return ok([]);

  if (method === 'GET' && /^\/api\/v1\/export-assets\/[^/]+\/content$/.test(path)) {
    return { status: 200, body: 'fixture', contentType: 'application/octet-stream' };
  }

  return null;
}

function users(): Schemas['User'][] {
  return Object.entries(actorProfiles).map(([subject, profile]) => ({
    id: profile.id,
    subject,
    displayName: profile.displayName,
    email: `${subject}@example.test`,
    active: true,
  }));
}

function ok(body: unknown): MockResponse {
  return { status: 200, body };
}

function created(body: unknown): MockResponse {
  return { status: 201, body };
}

function accepted(body: unknown): MockResponse {
  return { status: 202, body, headers: { Location: '/api/v1/test-attempt' } };
}
