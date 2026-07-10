import { expect, test as base, type APIRequestContext } from '@playwright/test';

import { actorHeaders, actors, type ActorSubject } from './actors';

type Diagnostics = {
  allowHttpFailure: (url: RegExp, status?: number) => void;
};

type Fixtures = {
  diagnostics: Diagnostics;
  asActor: (actor: ActorSubject) => Promise<void>;
  requestAs: (actor: ActorSubject) => APIRequestContext;
};

export const test = base.extend<Fixtures>({
  diagnostics: [async ({ page }, use) => {
    const failures: string[] = [];
    const allowed: Array<{ url: RegExp; status?: number }> = [];

    page.on('pageerror', (error) => failures.push(`pageerror: ${error.message}`));
    page.on('console', (message) => {
      if (message.type() === 'error') failures.push(`console: ${message.text()}`);
    });
    page.on('requestfailed', (request) => {
      failures.push(`requestfailed: ${request.method()} ${request.url()} ${request.failure()?.errorText ?? ''}`);
    });
    page.on('response', (response) => {
      if (response.status() < 500) return;
      const accepted = allowed.some(
        (rule) => rule.url.test(response.url()) && (rule.status === undefined || rule.status === response.status()),
      );
      if (!accepted) failures.push(`http: ${response.status()} ${response.request().method()} ${response.url()}`);
    });

    await use({
      allowHttpFailure: (url, status) => allowed.push({ url, status }),
    });

    expect(failures, 'unexpected browser diagnostics').toEqual([]);
  }, { auto: true }],
  asActor: async ({ context }, use) => {
    await use(async (actor) => {
      await context.setExtraHTTPHeaders(actorHeaders(actor));
      await context.addInitScript((subject) => sessionStorage.setItem('elcathon-test-actor', subject), actor);
    });
  },
  requestAs: async ({ request }, use) => {
    const originalFetch = request.fetch.bind(request);
    const contexts = new Map<ActorSubject, APIRequestContext>();
    const proxy = new Proxy(request, {
      get(target, property, receiver) {
        if (property === 'forActor') return (actor: ActorSubject) => contexts.get(actor);
        if (property === 'fetch') return originalFetch;
        return Reflect.get(target, property, receiver);
      },
    });
    for (const actor of Object.values(actors)) contexts.set(actor, proxy);
    await use((actor) => {
      const context = contexts.get(actor);
      if (!context) throw new Error(`Unknown actor: ${actor}`);
      return new Proxy(context, {
        get(target, property, receiver) {
          const value = Reflect.get(target, property, receiver);
          if (typeof value !== 'function') return value;
          if (!['get', 'post', 'put', 'patch', 'delete', 'fetch', 'head'].includes(String(property))) {
            return value.bind(target);
          }
          return (url: string, options: Record<string, unknown> = {}) =>
            value.call(target, url, {
              ...options,
              headers: { ...actorHeaders(actor), ...(options.headers as Record<string, string> | undefined) },
            });
        },
      });
    });
  },
});

export { expect } from '@playwright/test';
