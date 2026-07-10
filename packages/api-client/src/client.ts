import createClient, { type Middleware } from 'openapi-fetch';

import type { paths } from './schema.js';

export interface OfferApiClientOptions {
  baseUrl?: string;
  getAccessToken?: () => string | null;
  getTestActor?: () => string | null;
}

export function createOfferApiClient(options: OfferApiClientOptions = {}) {
  const runtimeOrigin = typeof globalThis.location === 'object' ? globalThis.location.origin : 'http://localhost';
  const client = createClient<paths>({ baseUrl: options.baseUrl ?? runtimeOrigin });
  const authentication: Middleware = {
    async onRequest({ request }) {
      const token = options.getAccessToken?.();
      const testActor = options.getTestActor?.();

      if (token) {
        request.headers.set('Authorization', `Bearer ${token}`);
      } else if (testActor) {
        request.headers.set('X-Test-Actor', testActor);
      }

      if (request.method !== 'GET' && request.method !== 'HEAD' && !request.headers.has('Idempotency-Key')) {
        request.headers.set('Idempotency-Key', crypto.randomUUID());
      }

      request.headers.set('Accept', 'application/json, application/octet-stream');
      return request;
    },
  };

  client.use(authentication);
  return client;
}

export type OfferApiClient = ReturnType<typeof createOfferApiClient>;
