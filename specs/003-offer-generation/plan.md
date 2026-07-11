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
**Primary Dependencies**: Spring Boot 3.3.5, Spring MVC, Spring JDBC, Spring Security resource
server, Flyway, pgvector-java, AWS SDK S3, springdoc; Angular 21.2, PrimeNG 21.1, RxJS 7.8,
Catppuccin tokens; `openapi-typescript`; FastAPI 0.115+, Pydantic, openpyxl, python-docx
**Storage**: PostgreSQL 16 with pgvector for authoritative state, embeddings, and the relational
revision ledger; S3-compatible object storage for source and generated binaries, with MinIO only as
the local adapter
**Testing**: JUnit 5, Spring Boot Test, MockMvc, H2-backed fast ledger tests, JaCoCo; Angular Vitest,
ESLint, generated-client compile checks, and coverage; pytest contract/golden/determinism tests;
Playwright browser/API acceptance against Compose PostgreSQL/pgvector and MinIO with manifest and
executed-result coverage enforcement
**Target Platform**: Modern Chromium browser; Spring and FastAPI on Linux containers or native
Linux/WSL/Windows development; GitHub Actions on Ubuntu
**Project Type**: Monorepo web application with one public Spring service, one Angular SPA, one
internal Python renderer, and local stateful infrastructure
**Performance Goals**: Release-gating criteria are a replay draft reviewable within 10 minutes from
offer creation and a feedback candidate ready within 90 seconds. Ordinary catalog/offer reads at p95
below 500 ms on the pilot dataset and persisted long-running attempts returned within 1 second are
non-gating observability targets until a successor feature defines the load profile, runner, and CI
environment needed for reproducible performance evidence
**Constraints**: No silent LIVE/REPLAY fallback; no current-time or random content in deterministic
exports; no hard deletion of evidence; no production dependency on Neo4j or a second frontend; no
browser access to FastAPI or object-store credentials; deterministic verification requires no live
AI secret; committed fixtures and object names are Windows-safe
**Scale/Scope**: First production-quality vertical slice for one published stream, four roles, and
a pilot offer workload. The schema and APIs support multiple stream versions and offers but do not
introduce tenancy, collaborative editing, or distributed services
**Public Contracts**: `contracts/public-api.yaml` is the authoritative external contract and
generates `packages/api-client` with `openapi-typescript`. Spring implements the contract with an
annotated controller; a runtime contract test requires the exact 42 operation IDs and rejects
undocumented operations. `contracts/docgen-api.yaml` is the separately versioned internal render
contract and is copied to the renderer owner. CI checks owner-copy, generated-client, and runtime
contract drift; generated Spring interfaces are intentionally not part of this implementation
**Canonical UI**: `apps/frontend-vibe` is the single product surface. The crafted runtime,
workspace entry, CI/Compose configuration, and Playwright project are removed. Route-level pages
consume `packages/api-client`; parallel handwritten API transport interfaces are removed
**AI Execution**: Every generation command explicitly selects `LIVE` or `REPLAY`. Separate adapters
receive pinned source/retrieval, prompt, skill, and policy versions. LIVE records actual provider,
model, parameters, request identity, timing, token usage, output, and failure. The live boundary
rejects blank/non-string content and invalid usage as `LIVE_PROVIDER_INVALID_OUTPUT`. REPLAY validates
a versioned package and input hash. Neither adapter invokes the other
**Authorization/Workflow**: JWT authentication supplies actor identity; persisted assignments grant
Author, Reviewer, Approver, and Admin capabilities. Spring enforces legal state transitions and
actor-level separation so a revision author or promoter cannot approve it. A production-disabled
E2E profile supplies deterministic test principals
**Traceability**: Published definitions, source versions, retrieval snapshots, attempts, revisions,
content units, citations, feedback, decisions, gate results, approvals, export attempts/assets, and
manifests are immutable and hash-addressed. The offer row is a lock-versioned current-state projection;
row locks serialize attempt admission, state transitions, and revision-number allocation. Audit events
are append-only and correlation-linked
**Runtime Matrix**: PostgreSQL/pgvector and MinIO run under Docker Compose; Spring, FastAPI, and
Angular can run natively on Linux, WSL, or Windows. CI runs the same migrations and contracts with
container dependencies. REPLAY plus curated fixtures is the default acceptance profile; LIVE is a
separate credentialed profile
**Coverage Contract**: Playwright must map and execute 100% of the 321 acceptance, route-state,
role-journey, public-operation, and transition evidence IDs with no skipped, focused, quarantined,
unmapped, or unexpectedly pending row. Source-code coverage is a separate regression signal with
explicit initial floors: Angular 15% statements, 15% branches, 6% functions, and 13% lines; Spring
80% lines and 60% branches; FastAPI 90% lines and 80% branches. These floors may only ratchet upward
and MUST NOT be presented as 100% Playwright acceptance coverage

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
  Spring Security, role assignments, transition commands, offer-row locks, lock-version checks, and author/promoter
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
|-- retirement-inventory.md
|-- verification.md
`-- tasks.md
```

### Source Code (repository root)

```text
apps/api-spring/
|-- pom.xml
`-- src/
    |-- main/
    |   |-- java/com/elcathon/offerengine/
    |   |   |-- OfferEngineApplication.java
    |   |   `-- v1/
    |   |       |-- api/              # one public adapter for the 42 OpenAPI operations
    |   |       |-- application/      # governed workflow, audit, and async completion
    |   |       |-- common/           # typed problems, hashing, correlation, and clock
    |   |       |-- config/           # JWT/local-E2E authentication and authorization
    |   |       |-- identity/         # current actor and persisted role lookup
    |   |       |-- integration/      # source, AI, renderer, and object-store ports/adapters
    |   |       |-- persistence/      # relational ledger and pgvector retrieval ledger
    |   |       `-- testsupport/      # production-disabled E2E controls
    |   `-- resources/
    |       |-- openapi/public-api.yaml
    |       |-- db/migration/
    |       `-- application*.yml
    `-- test/
        |-- java/com/elcathon/offerengine/v1/ # integration plus application/integration/persistence/testsupport tests
        `-- resources/schema-test.sql

apps/frontend-vibe/
`-- src/app/
    |-- core/                         # generated-client wrapper, auth, guards, async state
    |-- pages/                        # 15 route-level standalone workflow pages
    |-- shared/                       # accessible feedback and status primitives
    |-- app.component.ts              # canonical navigation shell
    `-- app.routes.ts                 # canonical route manifest source

packages/api-client/
|-- package.json
`-- src/
    |-- schema.ts                     # generated from the canonical public YAML
    |-- client.ts                     # typed Fetch transport
    `-- index.ts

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
|   |-- evidence.ts
|   |-- public-api.ts
|   |-- route-state.ts
|   |-- test.ts
|   `-- workflow.ts
|-- manifests/
|   |-- routes.json
|   |-- roles.json
|   `-- transitions.json
|-- scripts/
|   |-- verify-evidence.mjs
|   `-- verify-evidence-results.mjs
`-- specs/
    |-- accessibility-core.spec.ts
    |-- author-offer-generation.spec.ts
    |-- reviewer-feedback-loop.spec.ts
    |-- approver-governance-export.spec.ts
    |-- admin-stream-roles.spec.ts
    |-- traceability-audit.spec.ts
    |-- execution-modes.spec.ts
    |-- route-states.spec.ts
    |-- coverage-manifest.spec.ts
    `-- public-api.spec.ts

infra/compose/                        # PostgreSQL/pgvector and MinIO only for required state
packages/shared-fixtures/             # curated versioned replay/source fixtures
```

**Structure Decision**: Retain one monorepo and one deployable Spring process. The feature uses a
compact `v1` vertical slice: logical bounded contexts are enforced through controller,
application, persistence, identity, and integration ownership rather than speculative package
depth. Angular uses route-level standalone pages, and the generated API client and curated fixtures
are workspace packages. FastAPI remains a separate internal renderer because Python OOXML libraries
are its focused responsibility. `frontend-crafted`, graph/blueprint demo features, the old Spring
prototype packages, and Neo4j runtime configuration are retired; Flyway V1-V3 remain only as
migration history.

## Contract Strategy

1. Review and validate both canonical feature contracts before changing a consumer.
2. Copy the public contract byte-for-byte to
   `apps/api-spring/src/main/resources/openapi/public-api.yaml` as the Spring-owned resource.
3. Generate only the TypeScript schema in `packages/api-client/src/schema.ts` with pinned
   `openapi-typescript`; the small typed Fetch client remains hand-maintained against that schema.
4. Implement the Spring contract with annotated MVC endpoints in
   `v1/api/PublicOfferApiController.java`. `BackendContractIntegrationTest` compares runtime
   Springdoc operation IDs with the canonical 42-operation set and rejects retired endpoints.
5. Copy the internal render contract to `apps/docgen-fastapi/openapi/docgen-api.yaml`; renderer
   contract tests validate parity and Pydantic request/response behavior. Spring's internal HTTP
   client uses the same fields and fails on malformed or incomplete responses.
6. `scripts/check-contract-drift.mjs` compares canonical and owner copies byte-for-byte;
   `openapi-spec-validator` validates all four YAML files; and `openapi-typescript --check` rejects
   generated schema drift without modifying the worktree. Contract changes begin in this feature or
   a successor SpecKit feature and include consumer and browser evidence in the same change.

This approach preserves contract-first ownership without generated Spring interface/delegate code.
The controller is intentionally small, and runtime parity tests provide a stronger check against
the service that actually starts.

## Persistence And Retrieval Strategy

- Flyway V4 creates the governed offer ledger and immutability guards. Flyway V5 creates immutable
  source-chunk, retrieval-snapshot, and ranked snapshot-item tables plus a pgvector cosine index.
- Source processing stores exact source-version chunks, structured locators, payload hashes, a
  versioned embedding-model key, and embeddings. Chunk identity and uniqueness include that model
  key. The current deterministic replay/evidence index uses a 64-dimensional hashed normalized
  embedding; changing it requires a new supported configuration and new chunk/snapshot rows.
- Each generation command creates an immutable retrieval snapshot scoped to the offer's complete,
  sorted current successful source-version list. The snapshot freezes that list, its recomputable
  input hash, the query hash, embedding model, exact algorithm
  configuration, ordered snapshot-item and chunk IDs, rank, similarity, source-version identity,
  locator, and supporting text used by the attempt. Its integrity hash covers the policy, inputs,
  configuration, and ranked evidence; snapshot-scoped item IDs are intentionally excluded.
- `EXACT_SOURCE_SCOPE` materializes only chunks for the eligible source IDs and model key before exact
  cosine ranking with deterministic tie-breaks. Historical validation uses the configuration's
  supported-version registry entry, not whichever configuration is active later.
- Generation reads the guarded snapshot FK and cross-checks the attempt projection rather than
  running a second search. Citations therefore
  resolve to chunks selected before invocation, and later source replacement or re-indexing cannot
  change historical meaning.
- V5 does not backfill pre-V5 attempts from mutable current sources. It retains an explicit legacy
  `not recorded` state, rejects any new attempt without a snapshot, and prevents changes to the
  snapshot FK after insert.
- Fast Spring tests use `schema-test.sql` and H2 with the same ledger shapes plus an in-process
  cosine fallback. The Playwright E2E profile runs Flyway against Compose PostgreSQL/pgvector and
  uses Compose MinIO, so release evidence exercises the production vector operator, exact scoped
  query, S3 adapter, and immutable schema. HNSW is not a correctness dependency of the active mode.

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

- Add model-scoped extraction/chunk/embedding persistence, exact eligible-source retrieval, supported
  historical configurations, offer-scoped constraints, and immutable snapshots.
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
- Compute content, citation, unsupported, and gate-impact comparison snapshots.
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

- Implement one configured live-provider HTTP adapter with pinned provider/model parameters, strict
  typed output validation, and full attempt metadata; add deterministic provider-stub contract tests
  and visible failure handling.
- Remove fallback configuration and fabricated data paths.
- Remove `frontend-crafted`, its runtime entries, CI job, and Playwright project after the canonical
  pages replace its useful product behavior.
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
- Generation admission locks the offer row before checking state. Revision creation locks the same row
  before allocating `revision_number`; concurrent distinct commands cannot create duplicate initial
  attempts or collide on the per-offer revision unique key.
- Source admission/readiness uses the same offer row. Command receipt lookup serializes on the actor
  row so concurrent same-key transport retries return one response. Every async worker uses a locked
  boolean claim; SQL failures roll back completion and are terminalized through `REQUIRES_NEW` recovery.
- Validation uses `application/problem+json` with stable problem `type`, `code`, field violations,
  correlation ID, and recovery guidance.
- Downloads are authorized Spring endpoints that stream object storage bytes and verify the recorded
  checksum. Provider URLs are never returned as authoritative records.
- Pagination is cursor-based for offers and audit events. Histories use stable chronological order.

## Migration And Compatibility

- New Flyway migrations add the canonical schema without rewriting unverifiable legacy evidence.
- Existing V1-V3 tables remain as forward migration history but have no controller, repository,
  service, runtime seed, or UI path in the active `v1` application.
- Existing run, artifact, source-trace, suggestion, training, calculation, and prototype audit rows
  are excluded from the new public contract and are never represented as governed evidence.
- Old `/api/runs`, generic admin training/blueprint/graph/document endpoints, the complete
  `frontend-crafted` application, and handwritten Angular transport shapes are removed. There is no
  dual-write or compatibility API; retired browser paths resolve through the canonical wildcard.
- Development seeds are idempotent and produce the same published definition/replay hashes on every
  clean environment.

## Evidence Matrix

Exact obligation-level mappings live in `requirements-traceability.md` and route/operation/state
coverage lives in `test-matrix.md`. The plan assigns the following executable owners:

| Requirement / Scenario | Role | API operation / transition | UI route | Backend test | Playwright test |
|------------------------|------|----------------------------|----------|--------------|-----------------|
| FR-001 to FR-009; US1-AS1; US3-AS11; US6-AS1..5 | Admin/Author | stream draft/publish/retire; offer create | `/streams`, `/offers/new`, `/admin/streams/**` | `AdministrationIntegrationTest`, `OfferLifecycleIntegrationTest` | `admin-stream-roles.spec.ts`, `author-offer-generation.spec.ts` |
| FR-010 to FR-013; US1-AS2,7 | Author | source upload/replace/process | `/offers/:offerId/sources` | `OfferLifecycleIntegrationTest`, `SourceExtractorTest` | `author-offer-generation.spec.ts`, `route-states.spec.ts` |
| FR-014 to FR-021; US1-AS3,4,8; US5-AS1..6 | Author/Reviewer | generation attempt and poll | `/offers/:offerId/workspace` | `OfferLifecycleIntegrationTest` | `execution-modes.spec.ts`, `author-offer-generation.spec.ts` |
| FR-022 to FR-030; US1-AS5,6,9; US4-AS1..4 | Authorized | revision/citation/trace queries | `/offers/:offerId/revisions/:revisionId`, `/offers/:offerId/trace` | `OfferLifecycleIntegrationTest` | `traceability-audit.spec.ts` |
| FR-031 to FR-041; US2-AS1..9 | Reviewer | feedback attempt; compare; promote/reject | `/offers/:offerId/compare/:baseId/:candidateId` | `OfferLifecycleIntegrationTest` | `reviewer-feedback-loop.spec.ts` |
| FR-042 to FR-050; US3-AS1..5,10 | Reviewer/Approver | gate evaluate/acknowledge; approve/reject | `/offers/:offerId/governance` | `OfferLifecycleIntegrationTest` | `approver-governance-export.spec.ts` |
| FR-051 to FR-057; US3-AS6..9,11 | Approver | export attempt/poll/download | `/offers/:offerId/exports` | `OfferLifecycleIntegrationTest` | `approver-governance-export.spec.ts` |
| FR-058 to FR-063; US4-AS5,6; US6-AS6,7 | All/Admin | session, roles, audit, all protected commands | `/admin/users`, `/admin/audit`, protected routes | `AdministrationIntegrationTest`, `BackendContractIntegrationTest` | `admin-stream-roles.spec.ts`, `traceability-audit.spec.ts` |
| FR-064 to FR-068; all refresh/failure/UX obligations | All | persisted attempts and typed problems | Every active route | All `v1` integration tests | Every journey spec plus route-state, accessibility, evidence, and diagnostics guards |

## Verification Gates

1. OpenAPI semantic validation, canonical/owner-copy comparison, temporary generated-code diff, and
   Spring runtime operation parity and retired-route absence.
2. Fast H2 application tests for commands and ledger behavior, followed by Flyway V1-V5,
   pgvector retrieval, database immutability, and S3 behavior against Compose PostgreSQL/pgvector
   and MinIO through the full Playwright E2E profile.
3. Spring unit, context integration, security, storage, generation-adapter, retrieval, and contract
   suites with JaCoCo floors of 80% lines and 60% branches.
4. FastAPI schema, unit, golden, malformed-input, and 100-repeat determinism tests with coverage
   thresholds.
5. Angular generated-client compile, ESLint, component accessibility, route guard, error-state, and
   Vitest checks with initial floors of 15% statements, 15% branches, 6% functions, and 13% lines.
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
