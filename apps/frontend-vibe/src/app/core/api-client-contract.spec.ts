import { createOfferApiClient } from '@elcathon/api-client';

describe('generated API client authentication middleware', () => {
  it('sends the selected E2E actor and an idempotency key for mutations', async () => {
    let captured: Request | null = null;
    const client = createOfferApiClient({ getTestActor: () => 'reviewer.riley' });

    await client.POST('/api/v1/revisions/{revisionId}/feedback', {
      params: {
        path: { revisionId: '00000000-0000-0000-0000-000000000001' },
        header: { 'Idempotency-Key': crypto.randomUUID() },
      },
      body: {
        category: 'ACCURACY',
        severity: 'HIGH',
        requestedChange: 'Correct the duration.',
        expectedOutcome: 'Duration matches the cited source.',
      },
      fetch: async (request) => {
        captured = request;
        return new Response(JSON.stringify({
          id: '00000000-0000-0000-0000-000000000002',
          revisionId: '00000000-0000-0000-0000-000000000001',
          category: 'ACCURACY',
          severity: 'HIGH',
          requestedChange: 'Correct the duration.',
          expectedOutcome: 'Duration matches the cited source.',
          createdAt: '2026-07-10T10:00:00Z',
          createdBy: '00000000-0000-0000-0000-000000000003',
        }), { status: 201, headers: { 'Content-Type': 'application/json' } });
      },
    });

    expect(captured).not.toBeNull();
    expect(captured!.headers.get('X-Test-Actor')).toBe('reviewer.riley');
    expect(captured!.headers.get('Idempotency-Key')).toMatch(/^[0-9a-f-]{36}$/i);
    expect(captured!.headers.has('Authorization')).toBe(false);
  });

  it('prefers a production bearer token over the local actor header', async () => {
    let captured: Request | null = null;
    const client = createOfferApiClient({
      getAccessToken: () => 'signed-token',
      getTestActor: () => 'author.alex',
    });

    await client.GET('/api/v1/session', {
      fetch: async (request) => {
        captured = request;
        return new Response(JSON.stringify({
          actor: { id: '00000000-0000-0000-0000-000000000001', subject: 'author.alex', displayName: 'Alex Author' },
          roles: ['AUTHOR'],
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      },
    });

    expect(captured!.headers.get('Authorization')).toBe('Bearer signed-token');
    expect(captured!.headers.has('X-Test-Actor')).toBe(false);
  });
});
