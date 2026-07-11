# Implementation Plan: Traceable Offer Generation

**Branch**: `003-offer-generation` | **Date**: 2026-07-10 | **Spec**:
[`spec.md`](./spec.md)
**Input**: Feature specification from `specs/003-offer-generation/spec.md`

## Summary

Deliver one working `light_maintenance_response` offer flow through the canonical
`apps/frontend-vibe` application: publish a versioned stream, create an offer, upload and process
checked source versions, generate a cited immutable web-offer revision in explicit LIVE or REPLAY
mode, apply Reviewer feedback through candidate revisions, compare and promote or reject the
candidate, evaluate revision-specific gates, enforce independent approval, and export deterministic
DOCX, XLSX, and traceability-manifest assets from the approved revision.

The implementation uses a relational revision ledger in PostgreSQL with pgvector, provider-neutral
S3-compatible binary storage, Spring Boot as the public API and lifecycle owner, a generated Angular
OpenAPI client, and FastAPI as a stateless deterministic OOXML renderer. It removes silent fixture
fallback and retires `frontend-crafted`, Neo4j, generic blueprints, fabricated graph views, and
unverifiable demo routes from the active product surface.

## Technical Context

**Language/Version**: Java 21; TypeScript 5.9 with Angular 21.2; Python 3.12
**Primary Dependencies**: Spring Boot 3.3.5, Spring MVC, Spring Data JPA, Spring Security resource
server, Flyway, Spring AI provider adapter, AWS SDK S3, springdoc/OpenAPI Generator; Angular 21.2,
PrimeNG 21.1, RxJS 7.8, Catppuccin tokens; FastAPI 0.115+, Pydantic, openpyxl, python-docx
**Storage**: PostgreSQL 16 with pgvector for authoritative state, embeddings, and the relational
revision ledger; S3-compatible object storage for source and generated binaries, with MinIO only as
the local adapter
**Testing**: JUnit 5, Spring Boot Test, MockMvc, Testcontainers PostgreSQL/MinIO, JaCoCo; Angular
component tests and generated-client compile checks; pytest and deterministic binary golden tests;
Playwright browser/API acceptance suite with manifest coverage enforcement
**Target Platform**: Modern Chromium browser; Spring and FastAPI on Linux containers or native
Linux/WSL/Windows development; GitHub Actions on Ubuntu
**Project Type**: Monorepo web application with one public Spring service, one Angular SPA, one
internal Python renderer, and local stateful infrastructure
**Performance Goals**: Replay draft reviewable within 10 minutes from offer creation; feedback
candidate ready within 90 seconds; ordinary catalog and offer reads target p95 below 500 ms on the
pilot dataset; long-running source, generation, gate, and export work returns a persisted attempt
within 1 second and is polled asynchronously
**Constraints**: No silent LIVE/REPLAY fallback; no current-time or random content in deterministic
exports; no hard deletion of evidence; no production dependency on Neo4j or a second frontend; no
browser access to FastAPI or object-store credentials; deterministic verification requires no live
AI secret; committed fixtures and object names are Windows-safe
**Scale/Scope**: First production-quality vertical slice for one published stream, four roles, and
a pilot offer workload. The schema and APIs support multiple stream versions and offers but do not
introduce tenancy, collaborative editing, or distributed services
**Public Contracts**: `contracts/public-api.yaml` is the authoritative external contract and
generates Spring interfaces plus `packages/api-client`; `contracts/docgen-api.yaml` is the separately
versioned internal render contract. The implementation copies these reviewed contracts to the
owning source modules and CI rejects generated-client or runtime-contract drift
**Canonical UI**: `apps/frontend-vibe` becomes the single product surface. Useful accessible visual
patterns may be migrated from `frontend-crafted`, after which crafted runtime, workspace entry, CI,
Compose, and Playwright project are removed. Handwritten API transport interfaces are removed
**AI Execution**: Every generation command explicitly selects `LIVE` or `REPLAY`. Separate adapters
receive pinned source/retrieval, prompt, skill, and policy versions. LIVE records actual provider,
model, parameters, request identity, timing, token usage, output, and failure. REPLAY validates a
versioned package and input hash. Neither adapter invokes the other
**Authorization/Workflow**: JWT authentication supplies actor identity; persisted assignments grant
Author, Reviewer, Approver, and Admin capabilities. Spring enforces legal state transitions and
actor-level separation so a revision author or promoter cannot approve it. A production-disabled
E2E profile supplies deterministic test principals
**Traceability**: Published definitions, source versions, retrieval snapshots, attempts, revisions,
content units, citations, feedback, decisions, gate results, approvals, export attempts/assets, and
manifests are immutable and hash-addressed. The offer row is only an optimistic-locking current-state
projection. Audit events are append-only and correlation-linked
**Runtime Matrix**: PostgreSQL/pgvector and MinIO run under Docker Compose; Spring, FastAPI, and
Angular can run natively on Linux, WSL, or Windows. CI runs the same migrations and contracts with
container dependencies. REPLAY plus curated fixtures is the default acceptance profile; LIVE is a
separate credentialed profile
**Coverage Contract**: Playwright must map 100% of acceptance obligations, active routes and route
states, role journeys, public API operations, and user-visible lifecycle transitions with no skipped,
focused, or quarantined row. Source-code coverage is separate: Angular at least 85% statements,
lines, and functions plus 75% branches; Spring at least 80% lines and 70% branches; FastAPI at least
90% lines and 80% branches

## Constitution Check

*GATE: Passed before Phase 0 research and passed again after Phase 1 design.*

- [x] Public and internal contracts are defined before consumers.
  `contracts/public-api.yaml` owns the browser/Spring boundary and `contracts/docgen-api.yaml` owns
  the Spring/renderer boundary. Implementation generates consumers from pinned contracts.
- [x] The canonical UI uses generated transport types and no parallel API models.
  The plan creates `packages/api-client`, compiles it before Angular, and deletes handwritten DTOs.
- [x] Component ownership follows the constitution and adds no unapproved runtime.
  Spring owns business state and orchestration, PostgreSQL owns the ledger, S3 owns binaries,
  FastAPI renders, and one Angular app owns human workflow. Database-backed workers need no queue.
- [x] Published definitions and workflow evidence are immutable and reproducible.
  The data model provides version pins, canonical hashes, append-only decisions, database guards,
  and current-state projections that never replace history.
- [x] LIVE and REPLAY modes are explicit; failure never silently changes mode.
  Mode-specific contract fields, check constraints, separate adapters, and fault-injection evidence
  enforce the rule.
- [x] Roles, legal state transitions, and separation of duties are enforced server-side.
  Spring Security, role assignments, transition commands, optimistic locks, and author/promoter
  checks protect every governed mutation.
- [x] Export consumes an approved revision and has deterministic, persisted evidence.
  Spring validates the revision and approval, hashes the canonical payload, verifies renderer bytes,
  stores assets, and creates the lineage manifest. Partial failure cannot mark completion.
- [x] Every requirement, scenario, route, operation, and transition maps to automated evidence.
  The later `requirements-traceability.md` and `test-matrix.md` artifacts are release inputs; CI
  validates their complete mappings against the spec, route manifest, OpenAPI operations, and tests.
- [x] Local and CI commands are consistent across Linux, WSL, and Windows.
  Quickstart commands use wrappers and package scripts, path-safe fixtures, Compose for state, and a
  replay profile without external secrets.

### Post-Design Gate Result

Phase 1 introduces no gateway, queue, second product frontend, graph database, alternative write
model, or business logic in FastAPI. Both contracts, the relational model, and the quickstart retain
the ownership and evidence rules above. Result: **PASS** with no exception request.

## Project Structure

### Documentation (this feature)

```text
specs/003-offer-generation/
|-- spec.md
|-- plan.md
|-- research.md
|-- data-model.md
|-- quickstart.md
|-- contracts/
|   |-- public-api.yaml
|   `-- docgen-api.yaml
|-- requirements-traceability.md
|-- test-matrix.md
`-- tasks.md
```

### Source Code (repository root)

```text
apps/api-spring/
|-- pom.xml
`-- src/
    |-- main/
    |   |-- java/com/elcathon/offerengine/
    |   |   |-- definition/          # streams and immutable configuration versions
    |   |   |-- source/              # upload, extraction, chunking, embedding, retrieval
    |   |   |-- execution/           # offers, attempts, revisions, citations, feedback
    |   |   |-- governance/          # transitions, gates, acknowledgements, approval
    |   |   |-- export/              # render orchestration, assets, manifest, download
    |   |   |-- identityaudit/       # principal mapping, assignments, audit evidence
    |   |   `-- shared/              # typed errors, IDs, hashing, clock, storage ports
    |   `-- resources/
    |       |-- openapi/public-api.yaml
    |       |-- db/migration/
    |       `-- replay/light-maintenance-response-v1/
    `-- test/java/com/elcathon/offerengine/
        |-- contract/
        |-- definition/
        |-- source/
        |-- execution/
        |-- governance/
        |-- export/
        `-- identityaudit/

apps/frontend-vibe/
`-- src/app/
    |-- core/                         # auth, generated-client config, errors, route guards
    |-- shell/                        # canonical navigation and operation status
    |-- features/
    |   |-- streams/
    |   |-- offers/
    |   |-- sources/
    |   |-- revisions/
    |   |-- governance/
    |   |-- exports/
    |   |-- traceability/
    |   `-- administration/
    `-- shared/                       # accessible domain components, no transport models

packages/api-client/
|-- openapi-generator.json
|-- package.json
`-- src/                              # generated TypeScript Angular client, never hand-edited

apps/docgen-fastapi/
|-- app/
|   |-- main.py
|   |-- contracts.py
|   |-- canonical_ooxml.py
|   `-- renderers/
|       |-- docx_renderer.py
|       `-- xlsx_renderer.py
`-- tests/
    |-- contract/
    |-- golden/
    `-- test_determinism.py

tests/e2e/
|-- playwright.config.ts
|-- fixtures/
|   |-- actors.ts
|   |-- api.ts
|   |-- fault-injection.ts
|   `-- console-guard.ts
|-- manifests/
|   |-- requirements.json
|   |-- routes.json
|   |-- operations.json
|   `-- transitions.json
`-- specs/
    |-- author-offer-generation.spec.ts
    |-- reviewer-feedback-loop.spec.ts
    |-- approver-governance-export.spec.ts
    |-- admin-stream-roles.spec.ts
    |-- traceability-audit.spec.ts
    |-- execution-modes.spec.ts
    `-- public-api.spec.ts

infra/compose/                        # PostgreSQL/pgvector and MinIO only for required state
packages/shared-fixtures/             # curated versioned replay/source fixtures
```

**Structure Decision**: Retain one monorepo and one deployable Spring process, but organize Spring
by business ownership and Angular by route-level workflow. The generated API client and curated
fixtures become real workspace packages. FastAPI remains a separate internal renderer because
Python OOXML libraries are its focused responsibility. `frontend-crafted`, graph/blueprint demo
features, and Neo4j runtime configuration are retired after any selected accessible visual patterns
are migrated.

## Contract Strategy

1. Review and lint both feature contracts before implementation.
2. Copy the public contract unchanged to `apps/api-spring/src/main/resources/openapi/public-api.yaml`.
3. Pin OpenAPI Generator and generate Spring interface/delegate stubs plus
   `packages/api-client/src`; generated output is reproducible and CI-diffed.
4. Implement generated interfaces in context adapters. Runtime Springdoc output must contain the
   same operation IDs and schemas; a contract test detects drift or undocumented operations.
5. Copy the internal render contract to FastAPI contract tests and generate or validate Pydantic
   models against it. Spring's internal client uses the same schema.
6. Contract changes begin in this feature contract or a successor SpecKit feature, regenerate all
   consumers, and include contract and browser evidence in one change.

## Implementation Strategy

### Slice 1: Contract, Identity, Stream, Offer, And Source

- Add generated contracts/client and CI drift checks.
- Add Spring Security principal mapping, role assignments, test-only principals, typed problems,
  idempotency receipts, and transactional audit events.
- Add immutable stream configuration versions and publish/retire commands.
- Seed a validated `light_maintenance_response` version 1 with Windows-safe fixtures.
- Add offer creation pinned to a published version.
- Stream source bytes through Spring to object storage, verify checksums, process source versions,
  and expose persisted status.
- Replace the frontend stream/run shell with stream, offer, and source-intake routes using generated
  types and explicit loading, empty, denial, error, and retry states.

**Executable checkpoint**: An Author creates an offer, uploads every required source, refreshes the
browser, and reaches `READY_TO_GENERATE` with exact source-version evidence.

### Slice 2: Replay Generation And Traceable Web Offer

- Add extraction/chunk/embedding persistence, retrieval queries, and immutable snapshots.
- Add versioned prompts, skills, policies, and replay packages.
- Persist generation attempts before execution and implement separate replay adapter.
- Validate replay input hash; create immutable revision/content/citation rows only on success.
- Add offer workspace, citation evidence, unsupported markers, history, operation status, and
  manual revision commands.
- Add failure injection proving replay never invokes a live adapter and failed attempts create no
  revision.

**Executable checkpoint**: Replay produces a stable cited web offer, repeated execution matches
normalized hashes, unsupported content is governed, and every claim navigates to source evidence.

### Slice 3: Feedback, Candidate Comparison, And Promotion

- Add structured feedback commands and feedback-attempt linkage.
- Create candidate revisions without mutating the base.
- Compute content, citation, unsupported, calculation, and gate-impact comparison snapshots.
- Add Reviewer compare, promote, reject, and stale-candidate flows with optimistic concurrency.
- Reset gate and approval readiness for every promoted revision.

**Executable checkpoint**: A Reviewer submits feedback, compares immutable base/candidate evidence,
promotes or rejects with a reason, and can audit a concurrent stale-candidate outcome.

### Slice 4: Gates, Approval, And Audit

- Evaluate all pinned gate definitions into a complete immutable attempt.
- Enforce blocking and advisory semantics plus reasoned acknowledgements.
- Add approval/rejection decisions and actor-level author/promoter separation.
- Build chronological offer trace and filtered audit queries from real ledger relations.
- Add governance and traceability routes with role-appropriate actions and denial states.

**Executable checkpoint**: Blocking failures prevent approval and export, advisory warnings require
Reviewer acknowledgement, and an independent Approver can approve the exact eligible revision.

### Slice 5: Deterministic Export And Completion

- Implement the reviewed internal render contract for one DOCX/XLSX asset per call.
- Normalize OOXML metadata and ZIP timestamps/order; add repeat-render golden tests.
- Build canonical render payloads in Spring and verify renderer response hashes.
- Persist each asset through the S3-compatible port; retain partial failure and retry attempts.
- Build and store the canonical JSON traceability manifest in Spring.
- Add export status, download, checksum verification, partial failure, and retry UI.

**Executable checkpoint**: One approved revision produces DOCX, XLSX, and manifest assets with
stable checksums, while injected renderer/storage failure never reports completion or a placeholder.

### Slice 6: Live Mode, Retirement, And Release Evidence

- Implement one configured live provider adapter with pinned provider/model parameters and full
  attempt metadata; add deterministic provider-stub contract tests and visible failure handling.
- Remove fallback configuration and fabricated data paths.
- Migrate selected accessible visual patterns, then remove `frontend-crafted`, its runtime entries,
  CI job, and Playwright project.
- Remove or deactivate graph, blueprint, training, flow-demo, and fabricated viewer routes.
- Align health checks, ports, environment keys, Task commands, Compose, and CI.
- Complete the requirement, route, role, transition, and operation manifests and execute the full
  Playwright matrix with no skips or unexpected browser/network errors.

**Executable checkpoint**: Both LIVE and REPLAY are explicit and truthful, the single product UI
has no unresolved critical/major release defect, and the coverage validator reports exactly 100%.

## API And Concurrency Rules

- All mutation requests require bearer authentication, `Idempotency-Key`, and an optional caller
  correlation header; Spring returns the effective correlation ID.
- Long-running commands return `202 Accepted`, `Location`, and a persisted attempt resource.
- Retries use a new idempotency key and create a new attempt; transport repetition with the same key
  returns the original result.
- Commands that depend on an active revision include `expectedActiveRevisionId`; mismatches return
  `409` without state mutation.
- Validation uses `application/problem+json` with stable problem `type`, `code`, field violations,
  correlation ID, and recovery guidance.
- Downloads are authorized Spring endpoints that stream object storage bytes and verify the recorded
  checksum. Provider URLs are never returned as authoritative records.
- Pagination is cursor-based for offers and audit events. Histories use stable chronological order.

## Migration And Compatibility

- New Flyway migrations add the canonical schema without rewriting unverifiable legacy evidence.
- Existing domain/stream catalog rows are copied only through validation into draft definitions.
- Existing run, artifact, source-trace, suggestion, training, calculation, and audit rows remain
  read-only legacy data and are excluded from the new public contract.
- Old `/api/runs`, generic admin training/blueprint/graph endpoints, and handwritten Angular clients
  are removed after the new vertical path and evidence suite pass. There is no dual-write period.
- Development seeds are idempotent and produce the same published definition/replay hashes on every
  clean environment.

## Evidence Matrix

Exact obligation-level mappings live in `requirements-traceability.md` and route/operation/state
coverage lives in `test-matrix.md`. The plan assigns the following executable owners:

| Requirement / Scenario | Role | API operation / transition | UI route | Backend test | Playwright test |
|------------------------|------|----------------------------|----------|--------------|-----------------|
| FR-001 to FR-009; US1-AS1; US3-AS11; US6-AS1..5 | Admin/Author | stream draft/publish/retire; offer create | `/streams`, `/offers/new`, `/admin/streams/**` | `StreamVersionLifecycleIT`, `OfferCreationIT` | `admin-stream-roles.spec.ts`, `author-offer-generation.spec.ts` |
| FR-010 to FR-013; US1-AS2,7 | Author | source upload/replace/process | `/offers/:offerId/sources` | `SourceVersionIngestionIT` | `author-offer-generation.spec.ts` |
| FR-014 to FR-021; US1-AS3,4,8; US5-AS1..6 | Author/Reviewer | generation attempt and poll | `/offers/:offerId/workspace` | `GenerationModeIT`, `ReplayDeterminismIT` | `execution-modes.spec.ts`, `author-offer-generation.spec.ts` |
| FR-022 to FR-030; US1-AS5,6,9; US4-AS1..4 | Authorized | revision/citation/trace queries | `/offers/:offerId/revisions/:revisionId`, `/offers/:offerId/trace` | `RevisionTraceIT`, `CitationIntegrityIT` | `traceability-audit.spec.ts` |
| FR-031 to FR-041; US2-AS1..9 | Reviewer | feedback attempt; compare; promote/reject | `/offers/:offerId/compare/:baseId/:candidateId` | `FeedbackRevisionLifecycleIT` | `reviewer-feedback-loop.spec.ts` |
| FR-042 to FR-050; US3-AS1..5,10 | Reviewer/Approver | gate evaluate/acknowledge; approve/reject | `/offers/:offerId/governance` | `GovernanceSeparationIT` | `approver-governance-export.spec.ts` |
| FR-051 to FR-057; US3-AS6..9,11 | Approver | export attempt/poll/download | `/offers/:offerId/exports` | `ExportLifecycleIT`, `RenderContractIT` | `approver-governance-export.spec.ts` |
| FR-058 to FR-063; US4-AS5,6; US6-AS6,7 | All/Admin | session, roles, audit, all protected commands | `/admin/users`, `/admin/audit`, protected routes | `AuthorizationAuditIT` | `admin-stream-roles.spec.ts`, `traceability-audit.spec.ts` |
| FR-064 to FR-068; all refresh/failure/UX obligations | All | persisted attempts and typed problems | Every active route | Context integration tests | Every journey spec plus coverage/console guards |

## Verification Gates

1. OpenAPI lint, generated-code clean diff, and Spring runtime operation/schema parity.
2. Flyway migration against empty and legacy-shaped PostgreSQL; database immutability/constraint
   tests against real PostgreSQL, not H2 substitutes.
3. Spring unit, context integration, security, storage, AI adapter, and contract suites with JaCoCo
   thresholds.
4. FastAPI schema, unit, golden, malformed-input, and 100-repeat determinism tests with coverage
   thresholds.
5. Angular generated-client compile, component accessibility, route guard, error state, and unit
   coverage checks.
6. Compose configuration and health checks using the same ports and environment keys as native
   quickstart and CI.
7. Playwright coverage validator before execution and full Chromium suite afterward, with zero
   unmapped, skipped, quarantined, focused, page-error, console-error, or unexpected request-failure
   result.
8. Linux CI plus documented Windows/WSL command/path validation using the curated fixture set.
9. GitNexus analyze/status/detect-changes after material implementation and before integration.

## Complexity Tracking

No constitution violation or temporary exception is required. The relational revision ledger,
database-backed workers, one Angular frontend, one Spring process, and one internal renderer are the
simplest design that satisfies the approved traceability and deterministic-export obligations.
