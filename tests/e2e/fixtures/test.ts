import { expect, test as base, type APIRequestContext } from '@playwright/test';

import { actorHeaders, actors, type ActorSubject } from './actors';

type Diagnostics = {
  allowHttpFailure: (url: RegExp, status?: number) => void;
  allowRequestFailure: (url: RegExp, errorText?: RegExp) => void;
};

type Fixtures = {
  diagnostics: Diagnostics;
  asActor: (actor: ActorSubject) => Promise<void>;
  switchActor: (actor: ActorSubject) => Promise<void>;
  requestAs: (actor: ActorSubject) => APIRequestContext;
};

export const test = base.extend<Fixtures>({
  diagnostics: [async ({ page }, use) => {
    const failures: string[] = [];
    const allowed: Array<{ url: RegExp; status?: number }> = [];
    const allowedRequestFailures: Array<{ url: RegExp; errorText?: RegExp }> = [];
    const isAllowedUrl = (url: string) => allowed.some((rule) => {
      const pathname = new URL(url).pathname;
      return rule.url.test(url) || rule.url.test(pathname);
    });

    page.on('pageerror', (error) => failures.push(`pageerror: ${error.message}`));
    page.on('console', (message) => {
      if (message.type() !== 'error') return;
      const location = message.location().url;
      const expectedNetworkError = message.text().startsWith('Failed to load resource:') && Boolean(location) && isAllowedUrl(location);
      if (!expectedNetworkError) failures.push(`console: ${message.text()}`);
    });
    page.on('requestfailed', (request) => {
      const errorText = request.failure()?.errorText ?? '';
      const pathname = new URL(request.url()).pathname;
      const accepted = allowedRequestFailures.some((rule) => {
        const urlMatches = rule.url.test(request.url()) || rule.url.test(pathname);
        return urlMatches && (!rule.errorText || rule.errorText.test(errorText));
      });
      if (!accepted) failures.push(`requestfailed: ${request.method()} ${request.url()} ${errorText}`);
    });
    page.on('response', (response) => {
      if (response.status() < 400) return;
      const accepted = allowed.some((rule) => {
        const pathname = new URL(response.url()).pathname;
        const urlMatches = rule.url.test(response.url()) || rule.url.test(pathname);
        return urlMatches && (rule.status === undefined || rule.status === response.status());
      });
      if (!accepted) failures.push(`http: ${response.status()} ${response.request().method()} ${response.url()}`);
    });

    await use({
      allowHttpFailure: (url, status) => allowed.push({ url, status }),
      allowRequestFailure: (url, errorText) => allowedRequestFailures.push({ url, errorText }),
    });

    expect(failures, 'unexpected browser diagnostics').toEqual([]);
  }, { auto: true }],
  asActor: async ({ context, page }, use) => {
    await context.addInitScript(() => {
      const prefix = 'elcathon-actor-handoff:';
      if (window.name.startsWith(prefix)) {
        sessionStorage.setItem('elcathon-test-actor', window.name.slice(prefix.length));
        window.name = '';
      }
    });
    await use(async (actor) => {
      await page.evaluate((subject) => {
        window.name = `elcathon-actor-handoff:${subject}`;
        try {
          sessionStorage.setItem('elcathon-test-actor', subject);
        } catch {
          // about:blank has no storage origin; the one-shot init script handles the first navigation.
        }
      }, actor);
    });
  },
  switchActor: async ({ page }, use) => {
    await use(async (actor) => {
      const alreadyOnStreams = new URL(page.url()).pathname === '/streams';
      const catalogResponse = alreadyOnStreams
        ? null
        : page.waitForResponse((response) =>
            response.request().method() === 'GET' && new URL(response.url()).pathname === '/api/v1/streams',
          );
      await page.getByLabel('Test actor').selectOption(actor);
      await expect(page).toHaveURL(/\/streams$/);
      if (catalogResponse) {
        expect((await catalogResponse).status()).toBeLessThan(400);
      }
      await expect(page.getByRole('heading', { name: 'Offer streams' })).toBeVisible();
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
