import { buildTraceEvents } from './trace.page';

describe('buildTraceEvents', () => {
  it('links chronological evidence to its inspectable product surface', () => {
    const sha = 'a'.repeat(64);
    const trace = {
      offerId: 'offer-1',
      activeRevisionId: 'revision-1',
      currentExportAttempt: null,
      streamVersion: {},
      sourceVersions: [{ id: 'source-1', sourceResourceId: 'resource-1', versionNumber: 1,
        inputDefinitionKey: 'requirements', logicalName: 'Requirements', fileName: 'requirements.txt',
        mediaType: 'text/plain', sizeBytes: 10, sha256: sha, status: 'SUCCEEDED',
        createdAt: '2026-07-10T10:00:00Z' }],
      generationAttempts: [
        { id: 'generation-1', offerId: 'offer-1', mode: 'REPLAY', status: 'SUCCEEDED',
          generationPolicyVersionId: 'policy-1', inputHash: sha, resultingRevisionId: 'revision-1',
          initiatedBy: 'actor-1', createdAt: '2026-07-10T10:01:00Z' },
        { id: 'generation-2', offerId: 'offer-1', mode: 'LIVE', status: 'FAILED',
          generationPolicyVersionId: 'policy-1', inputHash: sha, failureMessage: 'Provider unavailable',
          initiatedBy: 'actor-1', createdAt: '2026-07-10T10:02:00Z' },
      ],
      revisions: [{ id: 'revision-1', offerId: 'offer-1', revisionNumber: 1, origin: 'GENERATION',
        status: 'ACTIVE', contentHash: sha, unsupportedCount: 0, createdAt: '2026-07-10T10:03:00Z',
        createdBy: 'actor-1' }],
      feedback: [{ id: 'feedback-1', revisionId: 'revision-1', category: 'ACCURACY', severity: 'HIGH',
        requestedChange: 'Clarify scope', expectedOutcome: 'Exact scope', createdAt: '2026-07-10T10:04:00Z',
        createdBy: 'actor-2' }],
      revisionDecisions: [{ id: 'decision-1', candidateRevisionId: 'revision-1', outcome: 'PROMOTED',
        reason: 'Accepted', decidedAt: '2026-07-10T10:05:00Z', decidedBy: 'actor-2' }],
      gateEvaluations: [{ id: 'gate-1', revisionId: 'revision-1', status: 'SUCCEEDED', inputHash: sha,
        results: [], initiatedBy: 'actor-2', createdAt: '2026-07-10T10:06:00Z' }],
      approvalDecisions: [{ id: 'approval-1', revisionId: 'revision-1', gateEvaluationAttemptId: 'gate-1',
        outcome: 'APPROVED', reason: 'Approved', decidedAt: '2026-07-10T10:07:00Z',
        decidedBy: 'actor-3' }],
      exportAttempts: [{ id: 'export-1', revisionId: 'revision-1', approvalDecisionId: 'approval-1',
        status: 'SUCCEEDED', renderPayloadHash: sha, assets: [], initiatedBy: 'actor-3',
        createdAt: '2026-07-10T10:08:00Z' }],
    } as unknown as Parameters<typeof buildTraceEvents>[0];

    const links = buildTraceEvents(trace, 'offer-1')
      .map((event) => `${event.linkLabel}:${event.link.join('/')}`);

    expect(links).toContain('Open sources:/offers/offer-1/sources');
    expect(links).toContain('Open revision:/offers/offer-1/revisions/revision-1');
    expect(links).toContain('Open workspace:/offers/offer-1/workspace');
    expect(links).toContain('Open governance:/offers/offer-1/governance');
    expect(links).toContain('Open exports:/offers/offer-1/exports');
  });
});
