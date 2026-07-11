import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../..');
const features = [
  { key: 'offer-generation', path: join(root, 'specs/003-offer-generation') },
  { key: 'stream-studio', path: join(root, 'specs/004-ai-stream-studio') },
];
const releaseMode = !process.argv.includes('--plan');

const read = (path) => readFileSync(path, 'utf8');
const unique = (values) => [...new Set(values)];
const matches = (text, regex, group = 0) => [...text.matchAll(regex)].map((match) => match[group]);
const fail = (message) => {
  console.error(`evidence: ${message}`);
  process.exitCode = 1;
};

const specifications = features.map((feature) => ({
  ...feature,
  spec: read(join(feature.path, 'spec.md')),
  traceability: read(join(feature.path, 'requirements-traceability.md')),
  matrix: read(join(feature.path, 'test-matrix.md')),
}));
const contract = read(join(features[0].path, 'contracts/public-api.yaml'));
const routes = JSON.parse(read(join(root, 'tests/e2e/manifests/routes.json')));
const transitions = JSON.parse(read(join(root, 'tests/e2e/manifests/transitions.json')));
const roles = JSON.parse(read(join(root, 'tests/e2e/manifests/roles.json')));

const requirements = specifications.flatMap((feature) =>
  unique(matches(feature.spec, /FR-\d{3}/g)).map((id) => `${feature.key}:${id}`));
const scenarios = specifications.flatMap((feature) =>
  unique(matches(feature.spec, /US\d-AS\d+/g)).map((id) => `${feature.key}:${id}`));
const operationIds = matches(contract, /^\s*operationId:\s*([A-Za-z0-9]+)/gm, 1);
const expectedEvidence = unique(matches(specifications
  .flatMap((feature) => [feature.traceability, feature.matrix]).join('\n'), /PW-[A-Za-z0-9-]+/g))
  .filter((id) => id !== 'PW-US' && !id.endsWith('-'));

if (requirements.length !== 98) fail(`expected 98 requirements, found ${requirements.length}`);
if (scenarios.length !== 74) fail(`expected 74 scenarios, found ${scenarios.length}`);
if (operationIds.length !== 50 || unique(operationIds).length !== 50) {
  fail(`expected 50 unique operationIds, found ${operationIds.length}/${unique(operationIds).length}`);
}
if (expectedEvidence.length !== 418) fail(`expected 418 evidence IDs, found ${expectedEvidence.length}`);
if (routes.active.length !== 16) fail(`expected 16 active routes, found ${routes.active.length}`);
if (routes.compatibility.length !== 13) fail(`expected 13 compatibility checks, found ${routes.compatibility.length}`);
if (transitions.transitions.length !== 13) fail(`expected 13 transitions, found ${transitions.transitions.length}`);
if (roles.journeys.length !== 7) fail(`expected 7 role journeys, found ${roles.journeys.length}`);

for (const route of routes.active) {
  for (const state of ['S', 'L', 'E', 'D', 'F']) {
    const id = `PW-${route.id}-${state}`;
    if (!expectedEvidence.includes(id)) fail(`route manifest ID is unmapped: ${id}`);
  }
}
for (const item of routes.compatibility) {
  if (!expectedEvidence.includes(item.id)) fail(`compatibility ID is unmapped: ${item.id}`);
}
for (const item of transitions.transitions) {
  for (const branch of ['S', 'F']) {
    const id = `PW-${item.id}-${branch}`;
    if (!expectedEvidence.includes(id)) fail(`transition ID is unmapped: ${id}`);
  }
}
for (const item of roles.journeys) {
  if (!expectedEvidence.includes(item.id)) fail(`role journey ID is unmapped: ${item.id}`);
}
for (const operationId of operationIds) {
  for (const branch of ['S', 'N']) {
    const id = `PW-API-${operationId}-${branch}`;
    if (!expectedEvidence.includes(id)) fail(`operation ID is unmapped: ${id}`);
  }
}

const specDir = join(root, 'tests/e2e/specs');
const testFiles = readdirSync(specDir)
  .filter((name) => name.endsWith('.spec.ts'))
  .map((name) => join(specDir, name));
const testSource = testFiles.map((path) => read(path)).join('\n');
const forbidden = [
  /\btest\.only\s*\(/,
  /\btest\.skip\s*\(/,
  /\btest\.fixme\s*\(/,
  /\bdescribe\.only\s*\(/,
  /\bdescribe\.skip\s*\(/,
  /\bquarantine\b/i,
];
for (const pattern of forbidden) {
  if (pattern.test(testSource)) fail(`forbidden test annotation or quarantine marker: ${pattern}`);
}

if (releaseMode) {
  const ownership = new Map(expectedEvidence.map((id) => [id, 0]));
  for (const id of matches(testSource, /PW-[A-Za-z0-9-]+/g)) {
    if (!ownership.has(id)) fail(`unknown evidence ID in tests: ${id}`);
    else ownership.set(id, ownership.get(id) + 1);
  }
  for (const [id, count] of ownership) {
    if (count !== 1) fail(`${id} must have exactly one executable owner, found ${count}`);
  }
}

if (!process.exitCode) {
  console.log(
    `evidence: mode=${releaseMode ? 'release' : 'plan'} requirements=${requirements.length} ` +
      `scenarios=${scenarios.length} routes=${routes.active.length} operations=${operationIds.length} ` +
      `transitions=${transitions.transitions.length} roles=${roles.journeys.length} ids=${expectedEvidence.length}`,
  );
}
