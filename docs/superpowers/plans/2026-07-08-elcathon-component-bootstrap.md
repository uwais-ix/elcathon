# Elcathon Component Bootstrap Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create the runnable Phase 1 skeleton for Spring Boot, FastAPI, two Angular apps, shared fixtures, local infra, and CI.

**Architecture:** The first implementation is top-down. Shared fixtures and API contracts come first, then each component exposes health and a fixture-backed workflow surface, then integration replaces mocks through generated contracts.

**Tech Stack:** Java 21, Spring Boot, Python 3.12/FastAPI, Angular 21, PrimeNG, PostgreSQL/pgvector, S3-compatible object storage (MinIO local/CI), Docker Compose, GitHub Actions, SpecKit, GitNexus.

---

## File Structure

```text
apps/api-spring/            Spring Boot public backend API
apps/docgen-fastapi/        Internal Python document producer
apps/frontend-vibe/         Angular PrimeNG Catppuccin MVP
apps/frontend-crafted/      Angular polished demo
packages/shared-fixtures/   Contract and demo JSON fixtures
packages/api-client/        Generated TypeScript API client
packages/theme-catppuccin/  PrimeNG Catppuccin preset
infra/compose/              Local Docker dependencies
scripts/                    Cross-platform helper scripts
.github/workflows/          CI and wiki sync
```

## Task 1: Shared Contract And Fixtures

**Files:**
- Create: `docs/api-contract.md`
- Create: `packages/shared-fixtures/package.json`
- Create: `packages/shared-fixtures/domains.json`
- Create: `packages/shared-fixtures/stream-run.json`
- Create: `packages/shared-fixtures/artifacts.json`

- [ ] **Step 1: Create the contract doc**

Write `docs/api-contract.md` with these endpoints:

```text
GET /api/health
GET /api/domains
GET /api/streams
POST /api/runs
GET /api/runs/{runId}
GET /api/runs/{runId}/artifacts
POST /api/runs/{runId}/export
```

- [ ] **Step 2: Add shared fixture package**

Create `packages/shared-fixtures/package.json`:

```json
{
  "name": "@elcathon/shared-fixtures",
  "private": true,
  "version": "0.1.0",
  "type": "module"
}
```

- [ ] **Step 3: Add the first stream fixture**

Create `packages/shared-fixtures/domains.json` with one `light` domain and one `light_maintenance_response` stream.

- [ ] **Step 4: Add run and artifact fixtures**

Create deterministic run and artifact JSON files with stable IDs:

```text
run-light-maintenance-demo
artifact-risk-table-001
artifact-compliance-matrix-001
```

- [ ] **Step 5: Verify JSON**

Run:

```bash
python -m json.tool packages/shared-fixtures/domains.json >/dev/null
python -m json.tool packages/shared-fixtures/stream-run.json >/dev/null
python -m json.tool packages/shared-fixtures/artifacts.json >/dev/null
```

Expected: all commands exit 0.

## Task 2: Local Infrastructure

**Files:**
- Create: `infra/compose/docker-compose.yml`
- Create: `Taskfile.yml`
- Modify: `.env.example`
- Modify: `docs/local-development.md`
- Modify: `docs/runtime-topology.md`

- [ ] **Step 1: Add Compose services**

Create `infra/compose/docker-compose.yml` with `postgres`, `minio` (object-storage implementation), optional `ollama`, and optional `neo4j` profiles using the ports in `docs/runtime-topology.md`.

- [ ] **Step 2: Add Taskfile command surface**

Create `Taskfile.yml` with these tasks:

```text
doctor
env:init
infra:up
infra:up:all
infra:down
infra:reset
logs
dev
test
ci
urls
```

- [ ] **Step 3: Verify infrastructure**

Run:

```bash
cp .env.example .env
docker compose -f infra/compose/docker-compose.yml --env-file .env up -d postgres minio
docker compose -f infra/compose/docker-compose.yml --env-file .env ps
```

Expected: `postgres` and `minio` are running.

## Task 3: Spring Boot API Skeleton

**Files:**
- Create: `apps/api-spring/**`
- Modify: `docs/api-contract.md`

- [ ] **Step 1: Scaffold Spring Boot**

Use Spring Initializr or the existing team-preferred generator with:

```text
Java 21
Spring Boot current stable
Spring Web
Validation
Actuator
Spring Data JPA
PostgreSQL Driver
Flyway
springdoc-openapi
```

- [ ] **Step 2: Add fixture-backed endpoints**

Implement:

```text
GET /api/health
GET /api/domains
GET /api/streams
POST /api/runs
GET /api/runs/{runId}
GET /api/runs/{runId}/artifacts
```

Use `packages/shared-fixtures` payloads until persistence is wired.

- [ ] **Step 3: Verify Spring**

Run:

```bash
cd apps/api-spring
./mvnw test
./mvnw spring-boot:run
```

Expected: tests pass and `curl http://localhost:8080/api/health` returns `{"status":"UP"}`.

## Task 4: FastAPI Docgen Skeleton

**Files:**
- Create: `apps/docgen-fastapi/**`

- [ ] **Step 1: Scaffold FastAPI app**

Create a Python project with:

```text
FastAPI
Uvicorn
Pydantic
openpyxl
pytest
ruff
```

- [ ] **Step 2: Add endpoints**

Implement:

```text
GET /health
POST /produce
```

`/produce` returns a deterministic manifest before storage upload is orchestrated by Spring.

- [ ] **Step 3: Verify FastAPI**

Run:

```bash
cd apps/docgen-fastapi
uv run pytest
uv run uvicorn app.main:app --host 0.0.0.0 --port 8090
```

Expected: tests pass and `curl http://localhost:8090/health` returns `{"status":"UP"}`.

## Task 5: Angular Vibe Skeleton

**Files:**
- Create: `apps/frontend-vibe/**`
- Create: `packages/theme-catppuccin/**`

- [ ] **Step 1: Scaffold Angular app**

Run the Angular CLI for `apps/frontend-vibe` with routing, SCSS, and strict TypeScript.

- [ ] **Step 2: Install PrimeNG**

Add PrimeNG 21, `@primeng/themes`, and PrimeIcons. Configure a Catppuccin preset in `packages/theme-catppuccin`.

- [ ] **Step 3: Add first workflow screen**

Build a compact operational shell with stream selection, run summary, artifacts, gates, and export action using shared fixtures.

- [ ] **Step 4: Verify Angular vibe**

Run:

```bash
cd apps/frontend-vibe
pnpm test
pnpm start -- --host 0.0.0.0 --port 4200
```

Expected: tests pass and the app renders at `http://localhost:4200`.

## Task 6: Angular Crafted Skeleton

**Files:**
- Create: `apps/frontend-crafted/**`

- [ ] **Step 1: Scaffold Angular app**

Run the Angular CLI for `apps/frontend-crafted` with routing, SCSS, and strict TypeScript.

- [ ] **Step 2: Add polished demo shell**

Build the same workflow as `frontend-vibe`, but with custom tokens and a stronger source trace/gates presentation.

- [ ] **Step 3: Verify Angular crafted**

Run:

```bash
cd apps/frontend-crafted
pnpm test
pnpm start -- --host 0.0.0.0 --port 4201
```

Expected: tests pass and the app renders at `http://localhost:4201`.

## Task 7: CI And Integration Smoke

**Files:**
- Create: `.github/workflows/ci.yml`
- Modify: `docs/ci-cd.md`
- Modify: `docs/wiki/CI-CD.md`

- [ ] **Step 1: Add path-aware CI**

Create jobs for:

```text
docs
spring
fastapi
frontend-vibe
frontend-crafted
```

- [ ] **Step 2: Add local CI task**

Wire `task ci` to run the same checks locally where practical.

- [ ] **Step 3: Verify**

Run:

```bash
task ci
```

Expected: docs, backend, docgen, and frontend smoke checks pass.

## Task 8: GitNexus Index

**Files:**
- Modify: `docs/gitnexus.md`
- Modify: `docs/wiki/GitNexus-Workflow.md`

- [ ] **Step 1: Index the scaffold**

Run:

```bash
gitnexus analyze --name elcathon --index-only /home/uwaisix/elcathon
gitnexus status
```

Expected: the repo is indexed as `elcathon`.

- [ ] **Step 2: Record indexing notes**

Update `docs/gitnexus.md` if the command, ignore rules, or index name changes.

## Self-Review

- Every task has an explicit write scope.
- Shared contracts precede service and frontend work.
- Each component has a narrow smoke command.
- Wiki and owner docs are included when workflow behavior changes.
- No lane requires editing another lane's files without coordinator approval.
