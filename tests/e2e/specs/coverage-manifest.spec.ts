import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { expect, test } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const unique = <T>(values: readonly T[]): T[] => [...new Set(values)];

test('coverage manifest matches the release architecture', async () => {
  const routeManifest = JSON.parse(read('tests/e2e/manifests/routes.json')) as {
    active: Array<{ path: string }>;
    compatibility: unknown[];
  };
  const angularRoutes = read('apps/frontend-vibe/src/app/app.routes.ts');
  const contract = read('specs/003-offer-generation/contracts/public-api.yaml');
  const controller = read(
    'apps/api-spring/src/main/java/com/elcathon/offerengine/v1/api/PublicOfferApiController.java',
  );

  const configuredPaths = [...angularRoutes.matchAll(/\bpath:\s*'([^']+)'/g)]
    .map((match) => match[1])
    .filter((path) => !['', 'admin', '**'].includes(path))
    .map((path) => `/${path}`);
  expect(configuredPaths).toHaveLength(15);
  expect([...configuredPaths].sort()).toEqual(routeManifest.active.map((route) => route.path).sort());

  const contractOperations = [...contract.matchAll(/^\s*operationId:\s*([A-Za-z0-9]+)/gm)]
    .map((match) => match[1]);
  const controllerOperations = [...controller.matchAll(/@Operation\(operationId = "([A-Za-z0-9]+)"\)/g)]
    .map((match) => match[1]);
  expect(contractOperations).toHaveLength(42);
  expect(unique(contractOperations)).toHaveLength(42);
  expect(unique(controllerOperations).sort()).toEqual(unique(contractOperations).sort());

  expect(routeManifest.active).toHaveLength(15);
  expect(routeManifest.compatibility).toHaveLength(13);
  expect(existsSync(join(root, 'apps/frontend-crafted'))).toBe(false);
  expect(angularRoutes).not.toMatch(/document-viewer|blueprints|graph|training|analytics|\/runs/);
});
