import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';

import { actors } from './actors';

const fixtureRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../fixtures/sources');
const streamVersionId = '10000000-0000-0000-0000-000000000001';

export interface OfferRecord {
  id: string;
  reference: string;
  title: string;
  state: string;
  activeRevisionId: string | null;
  streamVersionId: string;
  streamKey: string;
  streamVersionNumber: number;
}

export interface AttemptRecord {
  id: string;
  status: string;
  offerId?: string;
  revisionId?: string;
  mode?: 'LIVE' | 'REPLAY';
  baseRevisionId?: string | null;
  generationPolicyVersionId?: string;
  generationRuntime?: {
    presetKey: string;
    presetVersion?: number | null;
    displayName?: string | null;
    provider?: string | null;
    model?: string | null;
    parameters: Record<string, number>;
    adapterVersion?: string | null;
    configurationHash?: string | null;
  };
  retrievalSnapshotId?: string;
  retrievalSnapshot?: {
    id: string;
    offerId: string;
    generationPolicyVersionId: string;
    queryHash: string;
    inputHash: string;
    snapshotHash: string;
    embeddingModelKey: string;
    sourceVersionIds: string[];
    createdAt: string;
    configuration: {
      algorithmKey: string;
      distanceMetric: string;
      searchMode: 'EXACT_SOURCE_SCOPE';
      maxResults: number;
      embeddingModelKey: string;
      embeddingDimensions: number;
    };
    items: Array<{
      id: string;
      sourceChunkId: string;
      sourceVersionId: string;
      sourceSha256: string;
      rank: number;
      similarity: number;
      chunkHash: string;
      text: string;
    }>;
  };
  promptVersionId?: string;
  skillVersionId?: string;
  replayPackageVersionId?: string | null;
  inputHash?: string;
  outputHash?: string | null;
  provider?: string | null;
  model?: string | null;
  promptTokens?: number | null;
  completionTokens?: number | null;
  failureCode?: string | null;
  failureMessage?: string | null;
  resultingRevisionId?: string | null;
  approvalDecisionId?: string;
  renderPayloadHash?: string;
  initiatedBy?: string;
  createdAt?: string;
  completedAt?: string | null;
  assets?: Array<{ id: string; kind: string; status: string; sha256?: string | null }>;
}

export interface ReviewOffer {
  offer: OfferRecord;
  source: Record<string, unknown> & { id: string; sourceResourceId: string; sha256: string };
  attempt: AttemptRecord;
  revision: Record<string, unknown> & {
    id: string;
    contentHash: string;
    contentUnits: Array<Record<string, unknown> & { id: string }>;
  };
}

export interface ReadyOffer {
  offer: OfferRecord;
  source: ReviewOffer['source'];
}

export interface CandidateOffer extends ReviewOffer {
  feedback: Record<string, unknown> & { id: string };
  candidateAttempt: AttemptRecord;
  candidate: ReviewOffer['revision'] & { parentRevisionId: string };
}

export interface PromotedOffer extends CandidateOffer {
  decision: Record<string, unknown> & { id: string };
}

export interface GovernedOffer extends PromotedOffer {
  gateAttempt: AttemptRecord & {
    results: Array<{ id: string; severity: string; outcome: string; acknowledged?: boolean }>;
  };
  acknowledgement: Record<string, unknown> & { id: string };
}

export interface ApprovedOffer extends GovernedOffer {
  approval: Record<string, unknown> & { id: string };
}

export function commandHeaders(prefix: string): Record<string, string> {
  return { 'Idempotency-Key': `${prefix}-${crypto.randomUUID()}` };
}

export async function resetPlatform(request: APIRequestContext): Promise<void> {
  const response = await request.post('/api/test-support/reset', {
    data: { fixedInstant: '2026-07-10T12:00:00Z' },
  });
  expect(response.status(), await response.text()).toBe(204);
}

export async function expectJson<T>(response: APIResponse, status: number): Promise<T> {
  const body = await response.text();
  expect(response.status(), body).toBe(status);
  return JSON.parse(body) as T;
}

export async function waitForAttempt<T extends AttemptRecord>(
  request: APIRequestContext,
  path: string,
  terminal: readonly string[] = ['SUCCEEDED', 'FAILED', 'CANCELLED'],
): Promise<T> {
  let last: T | null = null;
  for (let index = 0; index < 160; index += 1) {
    const response = await request.get(path);
    last = await expectJson<T>(response, 200);
    if (terminal.includes(last.status)) return last;
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 100));
  }
  throw new Error(`Operation did not become terminal: ${path}; last=${JSON.stringify(last)}`);
}

export async function createOfferReadyForReview(
  requestAs: (actor: (typeof actors)[keyof typeof actors]) => APIRequestContext,
  title = 'Northstar maintenance response',
): Promise<ReviewOffer> {
  const ready = await createOfferWithProcessedSource(requestAs, title);
  const author = requestAs(actors.author);
  const acceptedAttempt = await expectJson<AttemptRecord>(
    await author.post(`/api/v1/offers/${ready.offer.id}/generation-attempts`, {
      headers: commandHeaders('generate-replay'),
      data: { mode: 'REPLAY' },
    }),
    202,
  );
  const attempt = await waitForAttempt<AttemptRecord>(
    author,
    `/api/v1/generation-attempts/${acceptedAttempt.id}`,
  );
  expect(attempt.status).toBe('SUCCEEDED');
  expect(attempt.resultingRevisionId).toBeTruthy();

  const currentOffer = await expectJson<OfferRecord>(await author.get(`/api/v1/offers/${ready.offer.id}`), 200);
  const revision = await expectJson<ReviewOffer['revision']>(
    await author.get(`/api/v1/revisions/${attempt.resultingRevisionId}`),
    200,
  );
  return { offer: currentOffer, source: ready.source, attempt, revision };
}

export async function createOfferWithProcessedSource(
  requestAs: (actor: (typeof actors)[keyof typeof actors]) => APIRequestContext,
  title = 'Northstar maintenance response',
  sourceFile: { name: string; mimeType: string; buffer: Buffer } = {
    name: 'requirements.txt',
    mimeType: 'text/plain',
    buffer: readFileSync(resolve(fixtureRoot, 'requirements.txt')),
  },
): Promise<ReadyOffer> {
  const author = requestAs(actors.author);
  const offer = await expectJson<OfferRecord>(await author.post('/api/v1/offers', {
    headers: commandHeaders('create-offer'),
    data: { streamVersionId, title },
  }), 201);
  const sourceAccepted = await expectJson<ReviewOffer['source']>(
    await author.post(`/api/v1/offers/${offer.id}/source-versions`, {
      headers: commandHeaders('upload-source'),
      multipart: {
        inputDefinitionKey: 'requirements',
        logicalName: sourceFile.name,
        file: sourceFile,
      },
    }),
    202,
  );
  const source = await waitForAttempt<ReviewOffer['source'] & AttemptRecord>(
    author,
    `/api/v1/source-versions/${sourceAccepted.id}`,
  );
  expect(source.status).toBe('SUCCEEDED');
  return { offer, source };
}

export async function createFeedbackCandidate(
  requestAs: (actor: (typeof actors)[keyof typeof actors]) => APIRequestContext,
  review: ReviewOffer,
): Promise<CandidateOffer> {
  const reviewer = requestAs(actors.reviewer);
  const feedback = await expectJson<CandidateOffer['feedback']>(
    await reviewer.post(`/api/v1/revisions/${review.revision.id}/feedback`, {
      headers: commandHeaders('feedback'),
      data: {
        contentUnitId: review.revision.contentUnits[0]?.id,
        category: 'ACCURACY',
        severity: 'HIGH',
        requestedChange: 'State the response window explicitly.',
        expectedOutcome: 'The executive summary contains a four-hour response commitment.',
      },
    }),
    201,
  );
  const acceptedAttempt = await expectJson<AttemptRecord>(
    await reviewer.post(`/api/v1/offers/${review.offer.id}/generation-attempts`, {
      headers: commandHeaders('feedback-replay'),
      data: {
        mode: 'REPLAY',
        baseRevisionId: review.revision.id,
        feedbackIds: [feedback.id],
      },
    }),
    202,
  );
  const candidateAttempt = await waitForAttempt<AttemptRecord>(
    reviewer,
    `/api/v1/generation-attempts/${acceptedAttempt.id}`,
  );
  expect(candidateAttempt.status).toBe('SUCCEEDED');
  const candidate = await expectJson<CandidateOffer['candidate']>(
    await reviewer.get(`/api/v1/revisions/${candidateAttempt.resultingRevisionId}`),
    200,
  );
  return { ...review, feedback, candidateAttempt, candidate };
}

export async function promoteCandidate(
  requestAs: (actor: (typeof actors)[keyof typeof actors]) => APIRequestContext,
  candidate: CandidateOffer,
): Promise<PromotedOffer> {
  const reviewer = requestAs(actors.reviewer);
  const decision = await expectJson<PromotedOffer['decision']>(
    await reviewer.post(`/api/v1/revisions/${candidate.candidate.id}/decisions`, {
      headers: commandHeaders('promote'),
      data: {
        outcome: 'PROMOTED',
        reason: 'The candidate resolves the grounded review request.',
        expectedActiveRevisionId: candidate.revision.id,
      },
    }),
    201,
  );
  return { ...candidate, decision };
}

export async function evaluateAndAcknowledge(
  requestAs: (actor: (typeof actors)[keyof typeof actors]) => APIRequestContext,
  promoted: PromotedOffer,
): Promise<GovernedOffer> {
  const reviewer = requestAs(actors.reviewer);
  const accepted = await expectJson<AttemptRecord>(
    await reviewer.post(`/api/v1/revisions/${promoted.candidate.id}/gate-evaluations`, {
      headers: commandHeaders('evaluate-gates'),
    }),
    202,
  );
  const gateAttempt = await waitForAttempt<GovernedOffer['gateAttempt']>(
    reviewer,
    `/api/v1/gate-evaluation-attempts/${accepted.id}`,
  );
  expect(gateAttempt.status).toBe('SUCCEEDED');
  expect(gateAttempt.results.some((result) => result.severity === 'BLOCKING' && result.outcome === 'PASS')).toBe(true);
  const warning = gateAttempt.results.find(
    (result) => result.severity === 'ADVISORY' && result.outcome === 'WARNING',
  );
  expect(warning).toBeTruthy();
  const acknowledgement = await expectJson<GovernedOffer['acknowledgement']>(
    await reviewer.post(`/api/v1/gate-results/${warning!.id}/acknowledgements`, {
      headers: commandHeaders('acknowledge-gate'),
      data: { reason: 'The advisory review was completed against the cited source.' },
    }),
    201,
  );
  return { ...promoted, gateAttempt, acknowledgement };
}

export async function approveRevision(
  requestAs: (actor: (typeof actors)[keyof typeof actors]) => APIRequestContext,
  governed: GovernedOffer,
): Promise<ApprovedOffer> {
  const approver = requestAs(actors.approver);
  const approval = await expectJson<ApprovedOffer['approval']>(
    await approver.post(`/api/v1/revisions/${governed.candidate.id}/approval-decisions`, {
      headers: commandHeaders('approve'),
      data: {
        outcome: 'APPROVED',
        reason: 'Independent approval after passing revision-specific governance.',
        gateEvaluationAttemptId: governed.gateAttempt.id,
        expectedActiveRevisionId: governed.candidate.id,
      },
    }),
    201,
  );
  return { ...governed, approval };
}

export async function exportApprovedRevision(
  requestAs: (actor: (typeof actors)[keyof typeof actors]) => APIRequestContext,
  approved: ApprovedOffer,
): Promise<AttemptRecord> {
  const approver = requestAs(actors.approver);
  const accepted = await expectJson<AttemptRecord>(
    await approver.post(`/api/v1/revisions/${approved.candidate.id}/export-attempts`, {
      headers: commandHeaders('export'),
      data: {
        approvalDecisionId: approved.approval.id,
        expectedActiveRevisionId: approved.candidate.id,
      },
    }),
    202,
  );
  return waitForAttempt<AttemptRecord>(approver, `/api/v1/export-attempts/${accepted.id}`);
}
