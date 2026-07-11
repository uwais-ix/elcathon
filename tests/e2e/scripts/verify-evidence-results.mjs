import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../..');
const features = [
  join(root, 'specs/003-offer-generation'),
  join(root, 'specs/004-ai-stream-studio'),
];
const resultsPath = resolve(process.argv[2] ?? join(root, 'tests/e2e/test-results/results.json'));

const read = (path) => readFileSync(path, 'utf8');
const unique = (values) => [...new Set(values)];
const matches = (text, regex) => [...text.matchAll(regex)].map((match) => match[0]);

const expected = unique(matches(
  features.flatMap((feature) => [
    read(join(feature, 'requirements-traceability.md')),
    read(join(feature, 'test-matrix.md')),
  ]).join('\n'),
  /PW-[A-Za-z0-9-]+/g,
)).filter((id) => id !== 'PW-US' && !id.endsWith('-'));

const report = JSON.parse(read(resultsPath));
const ownership = new Map(expected.map((id) => [id, []]));
const failures = [];

function visitSuite(suite, parents = []) {
  const path = [...parents, suite.title].filter(Boolean);
  for (const spec of suite.specs ?? []) {
    for (const test of spec.tests ?? []) {
      const terminal = test.results?.at(-1);
      const passed = test.status === 'expected' && terminal?.status === 'passed';
      const annotations = [
        ...(spec.annotations ?? []),
        ...(test.annotations ?? []),
        ...(terminal?.annotations ?? []),
      ];
      const ids = unique(annotations
        .filter((annotation) => annotation.type === 'evidence')
        .flatMap((annotation) => String(annotation.description ?? '').split(','))
        .map((id) => id.trim())
        .filter(Boolean));
      const owner = [...path, spec.title, test.projectName].filter(Boolean).join(' > ');

      if (ids.length === 0 && !spec.title.includes('coverage manifest')) {
        failures.push(`${owner}: executable test has no evidence annotation`);
      }
      for (const id of ids) {
        if (!ownership.has(id)) failures.push(`${owner}: unknown evidence ID ${id}`);
        else ownership.get(id).push({ owner, passed, status: terminal?.status ?? test.status });
      }
    }
  }
  for (const child of suite.suites ?? []) visitSuite(child, path);
}

for (const suite of report.suites ?? []) visitSuite(suite);

for (const [id, owners] of ownership) {
  if (owners.length !== 1) {
    failures.push(`${id}: expected one executed owner, found ${owners.length}`);
  } else if (!owners[0].passed) {
    failures.push(`${id}: owner did not pass (${owners[0].status}) at ${owners[0].owner}`);
  }
}

if (failures.length) {
  console.error(`evidence-results: FAIL (${failures.length} problems)`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`evidence-results: PASS ids=${expected.length} executed-owners=${ownership.size}`);
