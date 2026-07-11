# Quickstart: Traceable Offer Generation

This is the executable command surface for feature `003-offer-generation`. Exact release results
belong in `verification.md`; until that file records the final full run, these commands describe the
required gates rather than a claim that release verification is complete.

## Prerequisites

- Java 21
- Node.js 22 or newer and npm
- Python 3.12 and `uv`
- Docker with Compose
- Chromium installed by Playwright

Paths, fixture names, and package scripts are shared by Linux, WSL, and PowerShell. Shell-specific
wrappers may delegate to the same package scripts, but verification must not depend on Bash-only
path semantics.

## Initialize

From the repository root:

```bash
npm ci
task env:init
task infra:up
uv sync --project apps/docgen-fastapi --group dev
npx playwright install chromium
```

PowerShell uses `Copy-Item .env.example .env` for the first command. All other commands are the
same.

## Contract And Client Checks

The reviewed contracts are:

```text
specs/003-offer-generation/contracts/public-api.yaml
specs/003-offer-generation/contracts/docgen-api.yaml
```

Owner copies are validated against them, the TypeScript schema is generated, and Spring runtime
operation parity is checked by its contract integration test:

```bash
npm run api:generate
npm run contracts:check
npm run api:check
```

`api:check` uses `openapi-typescript --check` and does not modify the committed schema.
`contracts:check` compares both owner copies byte-for-byte, semantically validates all four YAML
files, and invokes the generated-client check. `BackendContractIntegrationTest` requires Spring
runtime OpenAPI to expose exactly the 42 canonical operation IDs and no retired controller surface.

## Run The Native Development Stack

Use four terminals after the dependency containers are healthy.

Spring Boot:

```bash
cd apps/api-spring
./mvnw spring-boot:run -Dspring-boot.run.profiles=local
```

FastAPI renderer:

```bash
cd apps/docgen-fastapi
uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8090
```

Canonical Angular frontend:

```bash
npm run start --workspace=@elcathon/frontend-vibe -- --host 0.0.0.0 --port 4200
```

The active endpoints are:

```text
Canonical UI       http://localhost:4200
Spring health      http://localhost:8080/actuator/health
Spring OpenAPI     http://localhost:8080/v3/api-docs
Renderer health    http://localhost:8090/health
MinIO console      http://localhost:9001
```

`frontend-crafted`, Neo4j, and fabricated graph/blueprint routes are not part of this runtime.

## Deterministic Acceptance Profile

The release suite uses the `e2e` Spring profile, seeded test principals, the versioned replay
package, and curated files under `tests/e2e/fixtures/`. It never reads ignored local source corpus
or calls a live AI provider.

```bash
npm run infra:up
npm run test:e2e
```

Playwright starts Spring, FastAPI, and Angular through its multi-server configuration. It runs one
canonical Chromium UI project and one public API project. Test data is isolated and every page
fixture fails on unexpected console errors, page errors, or request failures.

Before execution, the evidence validator checks:

```bash
npm run coverage --workspace=elcathon-e2e
```

The command must report all of the following at exactly 100 percent:

- 68 functional requirements
- 48 acceptance scenarios and each independently assertable outcome
- every active canonical route and required loading, empty, success, denial, and failure state
- every `operationId` in `contracts/public-api.yaml`
- every governed offer transition and role journey
- no `skip`, `fixme`, `only`, quarantine, or unmapped evidence row

## Primary Browser Journey

The deterministic acceptance journey proves this order:

1. An Admin inspects the published `light_maintenance_response` version 1 definition.
2. An Author creates an offer pinned to that exact version.
3. The Author uploads each required curated source and observes checked source versions.
4. The Author selects `REPLAY` and creates a traceable web-offer revision.
5. A Reviewer opens citations, submits structured feedback, and creates a candidate revision.
6. The Reviewer compares the candidate with its base and explicitly promotes it.
7. Gate evaluation records revision-specific blocking and advisory evidence.
8. An independent Approver approves the eligible revision.
9. Export produces DOCX, XLSX, and JSON manifest assets from that exact revision.
10. The trace view reconstructs stream, sources, attempts, revisions, feedback, gates, approval,
    exports, checksums, actors, and audit events.

Failure suites inject missing sources, replay-package mismatch, unavailable live provider, stale
candidate, failed gate, self-approval, unauthorized role, renderer failure, partial export, and
storage failure. None may produce a false success or prohibited state mutation.

## Component Verification

```bash
cd apps/api-spring && ./mvnw clean verify -B
cd ../docgen-fastapi && uv run pytest && uv run python scripts/check_coverage.py
cd ../..
npm run api:check
npm run lint --workspace=@elcathon/frontend-vibe
npm run test:coverage --workspace=@elcathon/frontend-vibe
npm run build --workspace=@elcathon/frontend-vibe
npm run coverage --workspace=elcathon-e2e
npm run test:e2e
docker compose -f infra/compose/docker-compose.yml config --quiet
docker compose -f infra/compose/docker-compose.full.yml config --quiet
```

The complete local verification command is exposed as:

```bash
npm run verify
```

Source-code coverage thresholds are enforced separately from Playwright acceptance completeness.
The initial regression floors are Angular 15 percent statements, 15 percent branches, 6 percent
functions, and 13 percent lines; Spring 80 percent lines and 60 percent branches; FastAPI 90 percent
lines and 80 percent branches. These are honest source metrics and must only ratchet upward. The
release claim "100 percent Playwright" applies only when all 321 mapped evidence IDs execute and
pass in the result validator.

## Export Determinism Check

The renderer test suite renders the same approved canonical payload 100 times. Every DOCX result
must have one checksum, every XLSX result must have one checksum, and payload identity must match
the request. OOXML metadata, ZIP member order, and ZIP timestamps are normalized. A renderer error
returns a typed failure and zero placeholder bytes.

## V5 Upgrade Drain

Existing environments must drain every `PENDING` or `RUNNING` generation attempt before Flyway V5.
The migration enforces this precondition because old in-flight work has no truthful ranked retrieval
snapshot to backfill. Follow `docs/v5-retrieval-upgrade.md`; terminal legacy attempts remain visible
as `not recorded` rather than receiving fabricated evidence.

## Reset

The destructive reset is scoped to named Elcathon volumes:

```bash
npm run infra:reset
```

It must never remove unrelated Docker volumes or inspect the ignored local corpus.
