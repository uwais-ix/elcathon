#!/usr/bin/env node

import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const copies = [
  {
    name: 'public API',
    canonical: 'specs/003-offer-generation/contracts/public-api.yaml',
    owner: 'apps/api-spring/src/main/resources/openapi/public-api.yaml',
  },
  {
    name: 'renderer API',
    canonical: 'specs/003-offer-generation/contracts/docgen-api.yaml',
    owner: 'apps/docgen-fastapi/openapi/docgen-api.yaml',
  },
];

const sha256 = (content) => createHash('sha256').update(content).digest('hex');
let hasDrift = false;

for (const contract of copies) {
  const canonicalPath = resolve(root, contract.canonical);
  const ownerPath = resolve(root, contract.owner);
  let canonical;
  let owner;

  try {
    [canonical, owner] = await Promise.all([readFile(canonicalPath), readFile(ownerPath)]);
  } catch (error) {
    console.error(`contract copy missing for ${contract.name}: ${error.message}`);
    hasDrift = true;
    continue;
  }

  if (!canonical.equals(owner)) {
    console.error(`contract drift detected for ${contract.name}`);
    console.error(`  canonical ${contract.canonical} (${sha256(canonical)})`);
    console.error(`  owner     ${contract.owner} (${sha256(owner)})`);
    hasDrift = true;
  }
}

if (hasDrift) {
  process.exitCode = 1;
} else {
  console.log(`contract drift: ${copies.length}/${copies.length} owner copies match`);
}
