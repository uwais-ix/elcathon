# Quickstart: AI Stream Studio

## Start

```bash
npm ci
npm run infra:up
task dev:docgen
task dev:spring
task dev:frontend
```

Open `http://127.0.0.1:4200`, choose **Sam Admin**, and open **Administration -> Streams**.

## Acceptance Walkthrough

1. Choose **Duplicate** on a published stream and create a new key/name.
2. Use the studio steps without editing JSON.
3. Upload curated DOCX and XLSX fixtures; inspect extracted regions and formula warnings.
4. Link template regions to canonical fields and preview the typed web offer.
5. Open **AI & Runtime**, keep **Application default**, select REPLAY, and generate a proposal.
6. Review grouped changes, apply selected groups, and confirm the draft revision advances.
7. Resolve Review blockers and publish the pinned definition.
8. Create an offer and open its Overview dashboard and focused views.
9. Open contextual help on every route and each studio step.

## Verification

```bash
npm run lint:frontend
npm run test:backend
npm run test:frontend
npm run contracts:check
npm run build
npm run infra:up
npm run test:e2e
npm run verify
```

Windows and WSL use the same npm/task entry points. Native PowerShell/WSL execution must be recorded before
integration when those environments are available.
