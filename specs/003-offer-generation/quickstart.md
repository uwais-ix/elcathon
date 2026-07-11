# Quickstart: Traceable Offer Generation

This is the executable target for feature `003-offer-generation`. Commands that do not pass yet
remain implementation work; they must not be documented as completed behavior.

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
cp .env.example .env
docker compose -f infra/compose/docker-compose.yml up -d postgres minio minio-init
npm ci
uv sync --project apps/docgen-fastapi --extra dev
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

Implementation copies them to their owning modules and generates the TypeScript client:

```bash
npm run api:generate
npm run api:check
```

`api:check` regenerates into a temporary location and fails when committed output, the Spring
runtime operation list, or either contract has drifted.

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
npm run start --workspace=apps/frontend-vibe -- --host 0.0.0.0 --port 4200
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
npm run e2e:infra
npm run e2e:test
```

Playwright starts Spring, FastAPI, and Angular through its multi-server configuration. It runs one
canonical Chromium UI project and one public API project. Test data is isolated and every page
fixture fails on unexpected console errors, page errors, or request failures.

Before execution, the evidence validator checks:

```bash
npm run e2e:coverage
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
./apps/api-spring/mvnw -f apps/api-spring/pom.xml verify
uv run --project apps/docgen-fastapi pytest
npm run api:check
npm run test --workspace=apps/frontend-vibe -- --watch=false
npm run build --workspace=apps/frontend-vibe
npm run e2e:coverage
npm run e2e:test
docker compose -f infra/compose/docker-compose.yml config --quiet
docker compose -f infra/compose/docker-compose.full.yml config --quiet
```

The complete local verification command is exposed as:

```bash
npm run verify
```

Source-code coverage thresholds are enforced separately from Playwright acceptance completeness:
Angular 85 percent statements/lines/functions and 75 percent branches; Spring 80 percent lines and
70 percent branches; FastAPI 90 percent lines and 80 percent branches.

## Export Determinism Check

The renderer test suite renders the same approved canonical payload 100 times. Every DOCX result
must have one checksum, every XLSX result must have one checksum, and payload identity must match
the request. OOXML metadata, ZIP member order, and ZIP timestamps are normalized. A renderer error
returns a typed failure and zero placeholder bytes.

## Reset

The destructive reset is scoped to named Elcathon volumes:

```bash
docker compose -f infra/compose/docker-compose.yml down -v
docker compose -f infra/compose/docker-compose.yml up -d postgres minio minio-init
```

It must never remove unrelated Docker volumes or inspect the ignored local corpus.
