# Component Map

## Legend

| Label | Meaning |
| --- | --- |
| Current | Path exists in the prototype on 2026-07-10 |
| Target | Required by `003-offer-generation`, but may not exist yet |
| Retire | Existing prototype path is outside the approved product architecture |

## Repository Map

```text
apps/
  api-spring/          Current; migrate to target bounded contexts
  docgen-fastapi/      Current; narrow to deterministic renderer contract
  frontend-vibe/       Current; canonical product frontend
  frontend-crafted/    Retire after presentation migration
packages/
  theme-catppuccin/    Current; canonical frontend theme tokens
  api-client/          Target; generated from Spring OpenAPI, not yet present
infra/
  compose/             Current; remove crafted and Neo4j from target profiles
  k8s/                 Current deployment scaffolding; reconcile after runtime contract
tests/
  e2e/                 Current smoke suite; replace with ADR-0019 evidence matrix
specs/
  003-offer-generation/ Target feature contract and implementation plan
docs/
  architecture.md      Target architecture plus current gaps
  adr/                 Decision history and superseding decisions
  wiki/                Canonical wiki source
```

## `apps/api-spring`

### Target Logical Boundaries

The following are bounded contexts, not a claim that matching Java package directories
already exist.

| Context | Target responsibility | Principal records |
| --- | --- | --- |
| Offer Definition | Validate, publish, supersede, and retire stream definitions | Domain, Stream, StreamVersion, SourceRequirement, DeliverableDefinition, GateDefinition |
| Source Intake And Retrieval | Register versioned bytes, extract/index, retrieve within pinned scope | SourceResource, SourceVersion, ExtractionAttempt, Chunk, CitationLocator |
| Offer Execution | Create pinned offers and explicit live/replay attempts; create revisions | Offer, GenerationAttempt, OfferRevision, ContentUnit, Citation |
| Governance | Feedback candidates, comparison, promotion/rejection, gates, approval | Feedback, CandidateDecision, GateEvaluation, ApprovalDecision |
| Governed Learning | Explicitly review versioned datasets or configuration changes | DatasetRevision, ConfigurationRevision |
| Export | Authorize and orchestrate deterministic approved-revision packages | ExportAttempt, ExportAsset, TraceabilityManifest |
| Identity And Audit | Enforce four roles, separation of duties, actor/correlation evidence | RoleAssignment, AuditEvent |

### Current Package Disposition

| Current package | Migration disposition |
| --- | --- |
| `domain/` | Seed for Offer Definition; current mutable stream model is not the target `StreamVersion` contract |
| `admin/` | Split responsibilities into Offer Definition, Governed Learning, and Identity/Audit; replace prototype roles |
| `run/` | Replace run/artifact bookkeeping with pinned Offer, attempts, immutable revisions, citations, gates, and legal transitions |
| `skill/` | Retain provider-neutral adapter; remove implicit fixture fallback and add explicit `LIVE`/`REPLAY` provenance |
| `export/` | Align with versioned FastAPI contract; remove fabricated fallback output; persist attempts and assets |
| `document/` | Resolve real SourceVersion or ExportAsset identifiers; no local fabricated document data |
| `calculation/` | Retain only stream-defined, versioned calculation behavior linked to revisions and gates |
| `integration/` | Decompose central orchestration into bounded application services; events follow committed state |
| `websocket/` | Optional status transport only; PostgreSQL remains authoritative and reconnects restore durable state |
| `common/` and `config/` | Keep cross-cutting code narrow; map errors to stable status/code/recovery contracts |

### Target Public Contract

Spring OpenAPI is authoritative. The concrete routes and schemas are produced in
`specs/003-offer-generation/contracts/` during planning. They must cover:

- stream draft validation, publication, successor creation, retirement, and lookup;
- offer creation and persisted lifecycle state;
- source registration/upload, versioning, processing status, and citation evidence;
- live/replay generation attempts, retries, revision history, and comparison;
- feedback, promotion/rejection, gates, approval/rejection, and authorization denial;
- deterministic export attempts, asset status/download, and manifest inspection;
- role assignments and append-only audit search.

The current controller list is prototype surface area, not the target contract.

## `apps/docgen-fastapi`

| Path | Current purpose | Target requirement |
| --- | --- | --- |
| `app/main.py` | FastAPI health and produce endpoint | Versioned renderer contract with explicit validation/failure |
| `app/models.py` | Pydantic request/response models | Match the Spring-owned resolved payload exactly |
| `app/renderers/docx_renderer.py` | DOCX renderer | Deterministic required DOCX output, no stub behavior |
| `app/renderers/xlsx_renderer.py` | XLSX renderer | Deterministic required XLSX output |
| `tests/` | Health/model/produce/renderer tests | Add contract, normalization, checksum, partial-failure, and repeatability evidence |

FastAPI receives a fully resolved payload and returns bytes plus manifest metadata. It does
not select an offer revision, call AI, authorize export, own gates, or persist current
business state.

## `apps/frontend-vibe`

`frontend-vibe` is the target canonical interface. Existing standalone Angular components
and PrimeNG theme integration are retained where they support the approved workflows.

### Target Route Capabilities

| Area | Required behavior |
| --- | --- |
| Streams | Admin validates/publishes immutable versions; users select only published, non-retired versions |
| Offer workspace | Author sees pinned stream, sources, persisted lifecycle state, attempt mode, revisions, and recovery |
| Source evidence | Content navigates to structured citations and exact source-version locators |
| Review | Reviewer records structured feedback and compares base/candidate content and citations |
| Governance | Reviewer promotes/rejects; Approver sees revision-specific gates and separation-of-duties result |
| Export | Eligible actor starts export and inspects DOCX/XLSX/manifest status and integrity evidence |
| Administration | Admin manages roles and definitions without bypassing review, gates, or approval |
| Audit | Authorized user reconstructs actor, correlation, attempt, revision, decision, and asset lineage |

Every route must render durable loading, empty, error, denial, stale, and retry states as
applicable. Success is shown only after backend evidence confirms it.

### Current Shared UI Disposition

| Prototype area | Disposition |
| --- | --- |
| `shared/document-viewer/` | May be adapted for real source/deliverable evidence; remove fabricated fallback content |
| `shared/blueprint-editor/` | Retire from active routes under ADR-0015 |
| `shared/graph-viz/` | Retire generic/fabricated views under ADR-0015; lineage can return later through an authoritative contract |
| flow/integration panels | Retire or rebuild only for a specified workflow backed by persisted state |
| local API/admin models | Replace with generated `packages/api-client` types |

## `apps/frontend-crafted`

Status: **Retire** under ADR-0015.

The application may be read as a source of useful layout or visual treatment during the
canonical-frontend migration. It receives no new product behavior. After migration it is
removed from the repository, Compose, nginx/runtime configuration, CORS, CI, Playwright,
and documentation.

## Packages

| Package | Status | Responsibility |
| --- | --- | --- |
| `packages/theme-catppuccin` | Current, retained | PrimeNG design tokens for the canonical frontend |
| `packages/api-client` | Target, absent | Generated TypeScript client and models from Spring OpenAPI |

Any deterministic replay or contract fixture location is selected in the feature plan.
Old documentation references to `packages/shared-fixtures` do not describe a current path.

## Infrastructure

| Path | Current state | Target change |
| --- | --- | --- |
| `infra/compose/docker-compose.yml` | PostgreSQL, MinIO, optional Ollama and Neo4j | Keep PostgreSQL/MinIO; explicit live profile; remove Neo4j from active product profiles |
| `infra/compose/docker-compose.full.yml` | Four app services including two frontends | Run Spring, FastAPI, and one canonical frontend only |
| `infra/k8s/` | Deployment scaffolding | Reconcile images, health, secrets, storage, and explicit AI mode after contracts stabilize |

## Playwright Evidence

Current files under `tests/e2e/specs/` are smoke tests for the prototype and two frontends.
They do not meet the target coverage contract.

The target suite has:

- one canonical UI project;
- one public API project with nonduplicated matching;
- stable IDs mapped to every acceptance obligation, role branch, route, operation,
  transition, failure, and regression;
- deterministic replay and live-failure injection;
- no skips, focus, quarantine, unexpected browser console errors, or unhandled requests;
- a generated 100 percent behavioral-coverage report separate from JavaScript line/branch
  coverage.

## Architecture References

- `specs/003-offer-generation/spec.md`
- `docs/architecture.md`
- `docs/runtime-topology.md`
- ADR-0015 through ADR-0019 in `docs/adr/`
