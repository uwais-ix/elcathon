# Tasks: Elcathon Component Bootstrap

> Generated from plan.md. Each task is independently executable.
> Parallel tasks marked [P] can run simultaneously in worktree lanes.

---

## Phase 1: Infrastructure & Tooling (blocking)

- [ ] T001 Create `infra/compose/docker-compose.yml` with PostgreSQL 16+pgvector (port 55432) and MinIO (API 9000, console 9001) services
- [ ] T002 [P] Create `infra/compose/init-db.sql` with pgvector extension and elcathon schema
- [ ] T003 [P] Create `infra/compose/init-storage.sh` to create MinIO bucket at startup
- [ ] T004 Create `Taskfile.yml` with commands: doctor, env:init, infra:up, infra:down, infra:reset, dev:spring, dev:docgen, dev:vibe, dev:crafted, test, ci, clean, urls
- [ ] T005 [P] Create `scripts/doctor.sh` — check prerequisites (Java 21, Node, pnpm, Python, Docker, Compose)
- [ ] T006 [P] Create `scripts/env-init.sh` — copy .env.example to .env

---

## Phase 2: Shared Packages (parallel with Phase 3)

- [ ] T007 Create `packages/shared-fixtures/package.json` and all JSON fixture files:
  - `fixtures/domains.json` — light, strategic_normal
  - `fixtures/streams.json` — light_maintenance_response
  - `fixtures/run.json` — sample stream run with resources
  - `fixtures/artifacts.json` — requirement and risk rows
  - `fixtures/gates.json` — compliance, cost, quality gate results
  - `fixtures/export.json` — export manifest with checksums
- [ ] T008 [P] Create `packages/theme-catppuccin/package.json` and `src/preset.ts` with Catppuccin Mocha Aura token preset for PrimeNG

---

## Phase 3: Spring Boot Backend (lane: backend-core)

- [ ] T009 Create `apps/api-spring/pom.xml` with Spring Boot 3.x, Java 21, Spring Web, Spring Data JPA, Flyway, PostgreSQL driver, AWS SDK S3, SpringDoc OpenAPI, test dependencies
- [ ] T010 Generate Maven wrapper (`mvnw`) in `apps/api-spring/`
- [ ] T011 Create `apps/api-spring/src/main/java/com/elcathon/offerengine/OfferEngineApplication.java` with main class
- [ ] T012 [P] Create `apps/api-spring/src/main/resources/application.yml` with datasource, JPA, Flyway, S3, and server config; add `application-local.yml` profile
- [ ] T013 Create JPA entities:
  - `domain/model/Domain.java` — key, name, description
  - `domain/model/Stream.java` — key, name, version, domain FK
  - `run/model/StreamRun.java` — status, stream FK, dates
  - `run/model/Resource.java` — filename, type, size, storage key, run FK
  - `run/model/Artifact.java` — type, content, source trace, confidence, run FK
  - `run/model/Gate.java` — type, status, run FK
- [ ] T014 [P] Create Spring Data repositories for all entities
- [ ] T015 [P] Create `resources/db/migration/V1__init_schema.sql` with all table DDL
- [ ] T016 Create seed data loader (`common/SeedDataLoader.java`) using CommandLineRunner
- [ ] T017 Create REST controllers:
  - `domain/controller/DomainController.java` — GET /api/domains
  - `domain/controller/StreamController.java` — GET /api/streams, GET /api/streams/{key}
  - `run/controller/RunController.java` — POST /api/runs, GET /api/runs/{id}, POST /api/runs/{id}/resources, GET /api/runs/{id}/artifacts, GET /api/runs/{id}/gates
  - `export/controller/ExportController.java` — POST /api/runs/{id}/export
- [ ] T018 [P] Create `config/OpenApiConfig.java` with SpringDoc OpenAPI group for public endpoints
- [ ] T019 [P] Create `config/CorsConfig.java` allowing origins from .env CORS_ALLOWED_ORIGINS
- [ ] T020 [P] Create `config/ObjectStorageConfig.java` with S3Client bean (S3-compatible, provider-neutral)
- [ ] T021 [P] Create `config/FastApiClientConfig.java` with RestClient bean for FastAPI calls
- [ ] T022 Create `skill/FixtureSkillService.java` that returns fixture artifact data for a run
- [ ] T023 Create `export/FastApiClient.java` that POSTs to FastAPI /produce and returns manifest+checksum
- [ ] T024 Create `common/dto/` package with StreamDto, RunDto, ArtifactDto, GateDto, ExportRequest, ExportResponse

---

## Phase 4: FastAPI Document Producer (lane: docgen-fastapi, parallel with Phase 3)

- [ ] T025 Create `apps/docgen-fastapi/pyproject.toml` with FastAPI, uvicorn, openpyxl, python-multipart
- [ ] T026 Create `apps/docgen-fastapi/app/__init__.py` and `app/main.py` with FastAPI app, /health endpoint
- [ ] T027 [P] Create `apps/docgen-fastapi/app/models.py` with Pydantic models: ProduceRequest, ProduceResponse, Manifest, RenderPayload
- [ ] T028 Create `apps/docgen-fastapi/app/renderers/xlsx_renderer.py` using openpyxl to generate deterministic XLSX from payload
- [ ] T029 [P] Create `apps/docgen-fastapi/app/renderers/docx_renderer.py` with DOCX generation stub
- [ ] T030 Create POST /produce endpoint that accepts RenderPayload, calls XLSX renderer, computes SHA-256 checksum, returns ProduceResponse with bytes+b64, manifest, checksum

---

## Phase 5: Frontend Vibe + Theme (lane: frontend-vibe, parallel with Phase 3)

- [ ] T031 Scaffold Angular 21 app in `apps/frontend-vibe/` with standalone components, routing
- [ ] T032 Add PrimeNG 21.x, @primeng/themes, PrimeIcons to package.json
- [ ] T033 Install theme-catppuccin workspace package and configure app.config.ts with providePrimeNG theme
- [ ] T034 [P] Create `app/app.routes.ts` with routes: / (stream list), /stream/:key (detail), /runs/:id (workspace)
- [ ] T035 [P] Create `app/pages/stream-list/` component with PrimeNG Table, data from /api/streams
- [ ] T036 [P] Create `app/pages/stream-detail/` component with stream info and "New Run" button
- [ ] T037 Create `app/pages/run-workspace/` with tabs/accordion for Resources, Artifacts, Gates, Export
- [ ] T038 [P] Create resource upload panel with PrimeNG FileUpload → POST /api/runs/{id}/resources
- [ ] T039 [P] Create artifact display with PrimeNG Table showing type, content, source trace, confidence
- [ ] T040 [P] Create gates panel with PrimeNG Tag/Chip for pass/fail per gate
- [ ] T041 [P] Create export trigger button → POST /api/runs/{id}/export, download result

---

## Phase 6: Frontend Crafted (lane: frontend-crafted, parallel with Phase 5)

- [ ] T042 Scaffold Angular 21 app in `apps/frontend-crafted/` with standalone components, routing, SCSS
- [ ] T043 [P] Create custom global SCSS with Catppuccin-inspired design tokens (no PrimeNG dependency)
- [ ] T044 [P] Create polished shell layout with sidebar, header, content area, route-based page loading
- [ ] T045 [P] Create `app/pages/stream-list/` with card-based layout showing streams with domain badges
- [ ] T046 Create `app/pages/run-workspace/` with source trace visualization and gate result cards

---

## Phase 7: CI/CD (lane: ci-cd, after all components exist)

- [ ] T047 Create `.github/workflows/ci.yml` with path-filtered jobs:
  - backend: Maven build+test on apps/api-spring/**
  - docgen: Python lint+test on apps/docgen-fastapi/**
  - frontend-vibe: Angular build on apps/frontend-vibe/**
  - frontend-crafted: Angular build on apps/frontend-crafted/**
  - compose: Docker Compose validate on infra/**
- [ ] T048 [P] Create `.github/workflows/wiki-sync.yml` to sync docs/wiki/** to GitHub Wiki
- [ ] T049 Create `.github/dependabot.yml` for automated dependency updates

---

## Phase 8: Integration & Verification

- [ ] T050 Merge all lane branches to main via PRs and resolve conflicts
- [ ] T051 Start all services (`task infra:up && task dev`) and verify /health on all 4 apps
- [ ] T052 Run E2E smoke: seed → list streams → create run → upload resource → trigger analysis → view artifacts → check gates → trigger export
- [ ] T053 [P] Run GitNexus: `gitnexus analyze --name elcathon --index-only /home/uwaisix/elcathon && gitnexus status`
- [ ] T054 [P] Update docs: wiki source pages, ADR if any architecture changes, README with current status

---

## Phase 9: Iterative Refinement (indefinite loop)

- [ ] T055 Run `$speckit-checklist` to generate quality checklist from current state
- [ ] T056 Run `$speckit-analyze` for cross-artifact consistency
- [ ] T057 Run `$speckit-tasks` to generate Phase 2 tasks (real RAG, real parsing, etc.)
- [ ] T058 Return to T055 — loop indefinitely

---

## Dependencies

```mermaid
flowchart TD
    T001 --> T004
    T002 --> T004
    T003 --> T004
    T004 --> T009
    T007 --> T016
    T009 --> T013
    T013 --> T015
    T015 --> T016
    T016 --> T017
    T017 --> T022
    T017 --> T023
    T025 --> T030
    T030 --> T023
    T031 --> T035
    T031 --> T036
    T035 --> T037
    T037 --> T038
    T037 --> T039
    T037 --> T040
    T037 --> T041
    T042 --> T045
    T042 --> T046
    T017 --> T035
    T017 --> T045
    T030 --> T041
    T024 --> T035
```

## Parallel Execution Plan

```text
Worker 1 (infra):      T001 → T002 → T003 → T004 → T005 → T006
Worker 2 (backend):    T009 → T010 → T011 → T012 → T013-015 → T016 → T017-024
Worker 3 (docgen):     T025 → T026 → T027 → T028-029 → T030
Worker 4 (vibe):       T031 → T032-033 → T034 → T035-036 → T037-041
Worker 5 (packages):   T007 → T008
Worker 6 (crafted):    T042 → T043-044 → T045-046  (starts after vibe)
Worker 7 (cicd):       T047 → T048 → T049  (starts after all components)
Worker M (merge):      T050 → T051 → T052 → T053 → T054
Worker I (iterate):    T055 → T056 → T057 → T058 (indefinite)
```
