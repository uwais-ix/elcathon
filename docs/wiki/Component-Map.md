# Component Map

## Repository Map

```text
apps/
  api-spring/          Spring Boot public API and governed workflow
  docgen-fastapi/      Internal deterministic DOCX/XLSX renderer
  frontend-vibe/       Single Angular product frontend
packages/
  api-client/          Generated public-contract schema and typed Fetch client
  shared-fixtures/     Windows-safe replay and source fixtures
  theme-catppuccin/    Canonical PrimeNG design tokens
infra/
  compose/             PostgreSQL/pgvector, MinIO, and full-stack topology
  k8s/                 One frontend, Spring, renderer, PostgreSQL, and MinIO scaffolding
tests/
  e2e/                 Chromium and public-API Playwright release evidence
specs/
  003-offer-generation/ Product contract, architecture, tasks, and evidence matrices
  004-ai-stream-studio/ Guided studio, dashboard, contracts, and expanded evidence
docs/
  architecture.md      Implemented architecture and pending release gates
  adr/                 Decision history
  wiki/                Canonical wiki source
```

`apps/frontend-crafted` and active Neo4j configuration are absent.

## Spring Offer Engine

```text
apps/api-spring/src/main/java/com/elcathon/offerengine/
  OfferEngineApplication.java
  v1/
    api/                 Governed offer and stream-administration controllers: 50 operations
    application/         Offer workflow plus Stream Studio orchestration, assistant, validator, worker, and runtime catalog
    common/              Problem responses, hashing, correlation, time
    config/              Security and production-disabled E2E actor filter
    identity/            Actor and role lookup
    integration/         Source, live provider, renderer, object storage
    persistence/         Relational ledger, seeding, pgvector retrieval ledger
    testsupport/         E2E reset, barriers, faults, and diagnostics
```

The logical business contexts are:

| Context | Owned behavior |
| --- | --- |
| Offer Definition | Stream drafts, validation, immutable publication, successor, retirement |
| Source Intake And Retrieval | Source versions, extraction, chunks, embeddings, readiness, frozen retrieval snapshots |
| Offer Execution | Pinned offers, LIVE/REPLAY attempts, revisions, content units, citations |
| Governance | Feedback candidates, comparison, decisions, gates, acknowledgements, approval separation |
| Export | Approved revision payload, deterministic assets, partial failure, retry, manifest |
| Identity And Audit | Four roles, initiating actor/system process, idempotency, correlation, hash-linked audit |

These are enforced in the compact `v1` application and persistence layer rather than mirrored by a
deep package tree. Flyway V4 owns the governed ledger; V5 owns model-versioned chunks, exact scoped
retrieval snapshots, and offer-scoped evidence constraints; V6 owns draft concurrency, immutable
template analysis, configuration proposals, decisions, and derivation references. V1-V3 remain
migration history with no active controllers.

## Canonical Angular Application

```text
apps/frontend-vibe/src/app/
  app.component.ts       Navigation shell and actor context
  app.routes.ts          Sixteen active route definitions
  core/                  Generated-client wrapper, auth, guards, async state
  pages/                 Standalone route-level workflow pages
  shared/                Navigation, structured content, help, feedback, and status primitives
```

| Page path | Workflow |
| --- | --- |
| `streams.page.ts`, `offers.page.ts`, `offer-create.page.ts` | Catalog and pinned offer creation |
| `sources.page.ts` | Multipart source intake, versions, failure recovery |
| `workspace.page.ts`, `revision.page.ts` | Explicit generation, feedback, content, citations, correction |
| `compare.page.ts` | Base/candidate evidence and promote/reject decisions |
| `governance.page.ts` | Gates, advisory acknowledgement, approval/rejection |
| `exports.page.ts` | Export attempts, partial failure, retry, checksums, download |
| `trace.page.ts` | Source, retrieval, generation, revision, decision, and package lineage |
| `admin-streams.page.ts`, `admin-stream-version.page.ts` | Stream lifecycle administration |
| `offer-overview.page.ts` | Offer progress, role-aware next action, activity, and web views |
| `admin-users.page.ts`, `admin-audit.page.ts` | Roles and append-only audit evidence |
| `error.page.ts` | Correlation-aware recovery without fabricated context |

Prototype graph, flow, blueprint, training, analytics, fabricated viewer, WebSocket, and duplicate
mobile/theme implementations are removed.

The stream-version page is a guided typed studio rather than a generic JSON editor. Canonical fields
connect immutable DOCX/XLSX template regions, safe calculations, generated content, web sections, and
output bindings. AI design attempts create immutable reviewable proposals. Runtime presets are
sanitized server projections whose concrete provider/model/version/hash are pinned on publication.

## API Client And Contracts

| Path | Responsibility |
| --- | --- |
| `specs/003-offer-generation/contracts/public-api.yaml` | Canonical public contract |
| `specs/004-ai-stream-studio/contracts/stream-studio-api.yaml` | Stream Studio contract design and traceability companion |
| `apps/api-spring/src/main/resources/openapi/public-api.yaml` | Validated Spring owner copy |
| `packages/api-client/src/schema.ts` | Generated TypeScript schema |
| `packages/api-client/src/client.ts` | Typed Fetch transport |
| `specs/003-offer-generation/contracts/docgen-api.yaml` | Canonical internal renderer contract |
| `apps/docgen-fastapi/openapi/docgen-api.yaml` | Renderer owner copy |

Spring uses annotated controllers rather than generated server interfaces. Runtime Springdoc parity
is the server-contract guard.

## Renderer

```text
apps/docgen-fastapi/
  app/contracts.py
  app/canonical_ooxml.py
  app/renderers/docx_renderer.py
  app/renderers/xlsx_renderer.py
  openapi/docgen-api.yaml
  tests/contract/
  tests/golden/
  tests/test_determinism.py
```

FastAPI validates one resolved payload, renders deterministic bytes, and returns hash and renderer
metadata. It does not call AI, retrieve sources, authorize, own gates, select revisions, or persist
business state.

## Playwright Evidence

```text
tests/e2e/
  playwright.config.ts
  fixtures/              Actors, API, route states, workflow, diagnostics
  manifests/             Routes, transitions, role journeys
  scripts/               Static ownership and executed-result validators
  specs/                 Journeys, route states, accessibility, public API
```

The suite has one Chromium project and one API project. It derives 50 public operations from the
canonical YAML and owns 418 evidence IDs across 16 routes. Static ownership is not release completion;
the final JSON result validator must observe each owner passing.

## Runtime

| File | Services |
| --- | --- |
| `infra/compose/docker-compose.yml` | PostgreSQL/pgvector, MinIO, bucket initialization |
| `infra/compose/docker-compose.full.yml` | Core state plus Spring, FastAPI, and one Angular app |
| `tests/e2e/playwright.config.ts` | Native Spring/FastAPI/Angular processes with dynamic ports against Compose state |

See `specs/003-offer-generation/retirement-inventory.md` for removed paths and the evidence required
to confirm their absence.
