# Architecture

## Document Status

This document describes the verified architecture on feature branch `004-stream-studio` as of
2026-07-11. The branch adds the guided Stream Studio, immutable AI configuration proposals, safe
profile-derived runtime presets, typed web views, and the offer dashboard. The complete root release
gate passed with 101/101 Playwright tests and all 418 behavioral evidence IDs executed by their
passing owners.

The first supported stream is:

```text
domain: light
stream: light_maintenance_response
required deliverables: reviewed web offer, DOCX, XLSX, traceability manifest
```

The web offer is the primary authoring and review representation. DOCX, XLSX, and the
manifest are final outputs produced from one approved web-offer revision.

## System Context

```mermaid
flowchart LR
  Browser[Browser]
  UI[Canonical Angular UI<br/>frontend-vibe]
  Client[Generated TypeScript client<br/>from Spring OpenAPI]

  subgraph Spring[Spring Boot Offer Engine]
    Definition[Offer Definition]
    Intake[Source Intake and Retrieval<br/>immutable snapshots]
    Execution[Offer Execution]
    Governance[Governance]
    Learning[Governed Learning]
    Export[Export Orchestration]
    Identity[Identity and Audit]
  end

  Pg[(PostgreSQL + pgvector<br/>authoritative ledger and retrieval)]
  Objects[(S3-compatible object storage<br/>source and deliverable bytes)]
  Renderer[FastAPI deterministic renderer]
  Live[Configured live AI provider]
  Replay[Versioned replay packages]

  Browser --> UI
  UI --> Client
  Client --> Spring
  Definition --> Pg
  Intake --> Pg
  Intake --> Objects
  Execution --> Pg
  Governance --> Pg
  Learning --> Pg
  Identity --> Pg
  Export --> Pg
  Execution -->|LIVE| Live
  Execution -->|REPLAY| Replay
  Export --> Renderer
  Export --> Objects
```

There is no browser-to-FastAPI, browser-to-storage, or browser-to-AI business path.
Temporary presigned object URLs may be issued by Spring after authorization.

Neo4j is not part of the active product topology. Traceability comes from the relational
revision ledger. A graph projection would require a future ADR and must never become the
source of truth.

## Ownership Boundaries

| Owner | Owns | Does not own |
| --- | --- | --- |
| Canonical Angular UI | Human workflow, accessible interaction, visible state and recovery | Business authorization, transition legality, fabricated fallback state |
| Spring Boot | Public API, business rules, state machine, AI orchestration, governance, audit, export authorization | Binary rendering or a second frontend contract |
| PostgreSQL + pgvector | Authoritative relational state, immutable lineage, retrieval chunks and embeddings | Source or export file bytes |
| S3-compatible storage | Versioned source bytes, replay packages, generated assets | Current business state or approval decisions |
| FastAPI renderer | Deterministic DOCX/XLSX rendering from a resolved payload | AI, retrieval, gates, approval, durable business state |
| Live AI provider | One requested live inference | Silent replay or durable product decisions |
| Replay package | Deterministic development, CI, and historical execution input | An implicit fallback for a failed live attempt |

## Backend Bounded Contexts

### Offer Definition

- Domain and stream registry.
- Draft, validation, publication, successor, retirement, and immutable `StreamVersion`.
- Versioned source requirements, generation/citation policies, gate definitions,
  deliverable definitions, prompt/skill references, and template references.
- Guided typed configuration compiled into a schema-versioned payload rather than edited as JSON.
- Immutable Office-template analysis, canonical fields, mappings, calculations, web views, and
  configuration-assistant proposals.

### Source Intake And Retrieval

- Logical source resources and immutable `SourceVersion` records.
- Integrity identifiers, object keys, media metadata, extraction attempts, chunks,
  locators, and embeddings.
- Readiness and failure evidence for mandatory source inputs.
- Retrieval restricted to the offer's pinned stream and source versions.

### Offer Execution

- `Offer` creation pinned to one published stream version.
- Explicit `LIVE` or `REPLAY` generation attempts recorded before invocation.
- Immutable offer revisions, content units, structured citations, and unsupported-content
  markers.
- Parent/base lineage, stale-candidate detection, and one explicit current-revision pointer.

### Governance

- Structured feedback against an exact revision and content unit.
- Candidate generation, base-to-candidate comparison, reasoned promotion or rejection.
- Revision-specific blocking and advisory gate evaluations.
- Approval and rejection with actor-level separation of duties.
- Server-enforced lifecycle transitions and authorization.

### Governed Learning

- Reviewed datasets or configuration revisions created through an explicit administrative
  workflow.
- Accepted offer feedback is evidence, not automatic global training.
- Prompts, skills, templates, replay packages, and model policy remain versioned inputs.

### Export

- Export eligibility for one approved revision.
- Resolved renderer payload construction and versioned renderer contract.
- Export attempts, deterministic assets, integrity identifiers, object keys, and manifest.
- Current-package selection only after every required deliverable succeeds.

### Identity And Audit

- Author, Reviewer, Approver, and Admin role assignments.
- Initiating actor and accountable system process for asynchronous work.
- Append-only audit evidence for mutations, automated decisions, failures, and denied
  protected actions.
- Correlation identities across commands, attempts, revisions, decisions, and exports.

## Relational Revision Ledger

The architecture is a relational ledger, not full event sourcing. Immutable evidence is
stored as normal related records, while a small number of versioned aggregates carry
current-state pointers.

```text
StreamVersion
  -> Offer
     -> SourceVersion(s)
        -> SourceChunk(s)
     -> GenerationAttempt
        -> RetrievalSnapshot -> ranked SourceChunk(s)
        -> OfferRevision
           -> ContentUnit -> Citation -> SourceVersion locator
           -> Feedback -> GenerationAttempt -> CandidateRevision
           -> GateEvaluation(s)
           -> ApprovalDecision
           -> ExportAttempt -> ExportAsset(s) -> TraceabilityManifest

Every mutation/failure/decision -> AuditEvent
```

Published definitions and historical evidence are immutable. Retrying creates another attempt.
Revising creates another revision. Replacing a source creates another source version. Promotion
changes the current pointer through an audited, concurrency-checked transition; it does not rewrite
prior records. Generation admission, state transitions, and per-offer revision-number allocation
serialize on the offer row so concurrent commands cannot create duplicate initial work or collide.
Source admission and readiness use the same lock. Command receipts serialize per actor, and every
async lane must win a persisted row claim before calling storage, AI, gates, or the renderer.

### Retrieval Snapshot Contract

Source processing extracts ordered chunks with exact source-version identity, typed locators,
supporting text, content hashes, and a versioned embedding-model key. PostgreSQL stores one immutable
chunk row per source ordinal and model key. The current deterministic replay/evidence index uses
normalized 64-dimensional hashed embeddings; a later semantic model must write new chunk and snapshot
rows rather than reinterpret history.

Before any LIVE or REPLAY invocation, Spring freezes the complete sorted set of current successful
source-version IDs. `EXACT_SOURCE_SCOPE` materializes only chunks for that set and the active model,
then applies exact cosine ordering with deterministic tie-breaks. It persists one immutable retrieval
snapshot containing that eligible set, its recomputable input hash, the query hash, model key, supported
algorithm configuration, ordered snapshot-item and chunk IDs, ranks, similarities, locators, and text.
The integrity hash covers the pinned generation policy, eligible inputs, configuration, and ranked
evidence while excluding only snapshot-scoped item IDs. Generation consumes the guarded snapshot FK
and cross-checks the attempt projection before constructing citations. Re-indexing, replacement, or a
model upgrade therefore cannot change earlier evidence.

Flyway V5 owns the source-chunk, retrieval-snapshot, and snapshot-item tables, offer-scoped composite
foreign keys, immutability guards, the post-V5 attempt snapshot guard, and pgvector cosine index. The
current exact mode does not depend on approximate HNSW results; that index is reserved for a future,
separately versioned search mode. V5 does not fabricate snapshots for
pre-V5 attempts because the old rows do not contain enough ranked evidence; those rows remain visibly
`not recorded`. H2 supplies a deterministic in-process cosine fallback only for fast
Spring tests. Release E2E runs Flyway and the native vector operator against Compose PostgreSQL with
pgvector. Upgrades must follow `docs/v5-retrieval-upgrade.md`; V5 refuses to apply while any pre-V5
generation attempt is `PENDING` or `RUNNING`.

Domain/provider failures are recorded in the completing transaction. A SQL persistence failure rolls
that transaction back; the worker then records a typed terminal failure and restores offer state in a
fresh transaction, preventing an attempt from being stranded in `PROCESSING` or `RUNNING`.

## Governed Lifecycle

The server is authoritative for transition legality. The exact acceptance behavior lives
in `specs/003-offer-generation/spec.md`.

| State | Principal transition | Outcome |
| --- | --- | --- |
| `DRAFT` | Author submits required sources | `SOURCES_PROCESSING` |
| `SOURCES_PROCESSING` | Intake completes | `READY_TO_GENERATE` or visible failure |
| `READY_TO_GENERATE` | Author starts an explicit attempt | `GENERATING` |
| `GENERATING` | Attempt creates an immutable revision | `IN_REVIEW` |
| `IN_REVIEW` | Reviewer submits feedback | New attempt and candidate, base unchanged |
| `IN_REVIEW` | Reviewer promotes a candidate | `GATES_PENDING` |
| `GATES_PENDING` | Gate evaluation completes | `AWAITING_APPROVAL` or blocked |
| `AWAITING_APPROVAL` | Eligible Approver decides | `APPROVED` or `CHANGES_REQUESTED` |
| `APPROVED` | Required export starts | `EXPORTING` |
| `EXPORTING` | All assets and manifest validate | `COMPLETE` |

A user holding multiple roles still cannot approve a revision they authored or promoted.
Admin authority does not bypass review, blocking gates, or approval.

## AI Execution Contract

`LIVE` and `REPLAY` are explicit attempt modes:

- `LIVE` calls the configured live-provider adapter. The boundary requires nonblank provider, model,
  and content plus nonnegative usage counts. Provider or validation failure records a typed failed
  live attempt and produces no successful revision.
- `REPLAY` reads an integrity-checked, versioned package and makes no live model call.
  Identical versions and inputs produce identical normalized output and trace identifiers.
- Neither mode silently changes to the other.
- Each attempt retains mode, provider/model where applicable, prompt/skill/replay versions,
  stream and input identifiers, timing, usage metadata, citations, output identity, status,
  and failure detail.

Schema-two LIVE generation returns typed canonical `fields` plus an optional `evidence` map from each
field key to retrieved `sourceChunkId` values. Spring accepts a `DIRECT` citation only when the ID is
present in that attempt's frozen retrieval snapshot and belongs to supported source content. A value
with missing, malformed, or foreign evidence remains visible but is marked unsupported, receives no
citation, and blocks governance. Merely placing source text in a prompt never establishes support.

## Guided Stream Configuration

The Stream Studio is a bounded capability inside Spring, not a second orchestration system. An Admin
works through overview, required files, templates and content, calculations and links, checks, AI
runtime, and review. Angular sends typed configuration through the generated client; Spring validates
and compiles the draft payload. The published payload remains the immutable definition consumed by
offer execution.

```text
Office template region
  <-> canonical field
      -> allowlisted calculation
      -> web section
      -> generated content and review
      -> DOCX/XLSX template binding
```

Template bytes are hash-addressed in object storage and template metadata, extracted regions,
formulas, warnings, and analyzer version are immutable ledger evidence. The Office analyzer reads
supported structures but never executes macros or arbitrary formula code. Duplication creates a new
draft with derivation provenance and reuses immutable template references; later edits and publication
are independent.

AI-assisted configuration uses the same explicit `LIVE` or `REPLAY` distinction as offer generation.
The attempt is pinned to one draft revision, template hashes, prompt/generator versions, and a resolved
runtime snapshot. Success creates an immutable proposal, not a mutation. An Admin applies selected
proposal groups with optimistic concurrency or dismisses them with a recorded reason.

The default runtime comes from the active Spring profile. The public catalog contains only preset key,
label, provider, concrete model, and allowlisted tuning values. Provider URLs, credentials, tokens, and
other secrets never enter the browser contract. Publication pins the resolved runtime version and
configuration hash so later profile changes cannot reinterpret an existing stream.

The offer dashboard is a computed projection over the existing ledger. It summarizes source readiness,
revisions, feedback, gates, approval, exports, trace activity, available web views, and the current
actor's next legal action. It does not introduce states or bypass the governed lifecycle.
Gate and approval summaries are scoped to the offer's active revision; historical evidence cannot make
a successor revision appear ready. Review links target an existing immutable revision and stay hidden
until one exists.

Manual correction is also server-authoritative. For schema-two revisions Spring accepts the complete
normalized document for optimistic concurrency, derives the allowed scalar canonical-field changes,
rejects structure, metadata, calculated-field, type, unknown-field, and no-op edits, then rebuilds the
configured section projection. Dependent calculations are recomputed, citations for affected sections
are removed, unaffected evidence is preserved, and reason, changed fields, affected sections, removed
citation IDs, parent revision, and before/after hashes remain traceable. Schema-one revisions retain the
legacy compatibility path.

## Export Contract

Spring authorizes and orchestrates export. It sends FastAPI a resolved render payload that
already identifies the approved revision, content, deliverable definition, template, and
renderer version. FastAPI returns rendered bytes and manifest metadata; Spring validates
and stores them through the S3-compatible interface.

An export package is current only when the reviewed web offer, DOCX, XLSX, and manifest all
reference the same approved revision and all integrity checks pass. Partial output remains
historical evidence but is never presented as complete. A retry creates a new attempt.

## Contract And Interface Policy

- `specs/003-offer-generation/contracts/public-api.yaml` is the canonical public HTTP contract.
- `packages/api-client/src/schema.ts` is generated with `openapi-typescript`; its typed Fetch client
  is consumed by the canonical UI.
- Spring uses annotated MVC endpoints rather than generated server interfaces. A runtime Springdoc
  test requires exactly the canonical 50 operation IDs and rejects retired controller routes.
- The Spring-to-FastAPI render contract is versioned and contract-tested independently.
- Errors use stable codes and actionable details; missing resources and invalid routes are
  not reported as generic server failures.
- Long-running intake, generation, gate, and export work exposes persisted status and can
  be resumed without duplicate commands.
- UI success state comes only from durable backend evidence.

## Release Evidence

Playwright provides release evidence for every acceptance obligation, active route, role
journey, public API operation, governed transition, failure branch, and fixed frontend
regression. The expanded release criterion is 418/418 mapped and executed behavioral evidence IDs, not 100
percent source line coverage. No skipped, focused, quarantined, unmapped, or unexpectedly pending
test contributes to release evidence.

Backend, renderer, contract, and component tests remain required below the browser layer.
Their initial regression floors are Angular 15% statements, 15% branches, 6% functions, and 13%
lines; Spring 80% lines and 60% branches; and renderer 90% lines and 80% branches. These metrics are
reported separately and only ratchet upward. See ADR-0019 and the feature evidence matrix for the
complete definition.

## Implemented Layout

The business contexts above are logical ownership boundaries. The first vertical slice uses a
compact implementation rather than a directory per domain concept:

| Path | Current responsibility |
| --- | --- |
| `v1/api/PublicOfferApiController.java`, `StreamAdministrationController.java` | Thin adapters for the canonical 50 public operations |
| `v1/application/OfferWorkflowService.java` | Commands, queries, state transitions, feedback, gates, approval, export, and trace assembly |
| `v1/application/StreamStudioService.java` | Transactional draft/template/proposal/decision orchestration and offer-dashboard projection |
| `v1/application/StreamConfigurationAssistant.java` | Replay/live proposal synthesis, prompt parsing, and untrusted generated-configuration validation |
| `v1/application/StreamDefinitionValidator.java` | Shared grouped validation for draft checks and immutable publication |
| `v1/application/StreamStudioWorker.java` | Persisted configuration-proposal execution and terminal failure handling |
| `v1/application/WorkflowWorker.java` | Persisted asynchronous source, generation, gate, and export completion |
| `v1/application/AuditService.java` | Append-only correlated and hash-linked audit evidence |
| `v1/persistence/LedgerRepository.java` | Governed relational records, receipts, and current projections |
| `v1/persistence/RetrievalLedger.java` | Chunk embeddings, cosine retrieval, immutable snapshots, and diagnostics |
| `v1/integration/**` | Source extractors, live provider, renderer, and object-store ports/adapters |
| `frontend-vibe/src/app/pages/**` | Sixteen standalone route pages for Author, Reviewer, Approver, and Admin workflows |
| `packages/api-client` | TypeScript schema generated from the canonical YAML plus typed Fetch transport |

The compact workflow service is acceptable for the first stream because the lifecycle shares one
transaction boundary. Extract a bounded-context service only when its independent change cadence or
transaction rules justify the additional abstraction.

## Implementation And Release Status

| Area | Feature-branch state | Verification result |
| --- | --- | --- |
| Product UI | One `frontend-vibe`; crafted, graph, flow, blueprint, training, and fabricated viewer code removed | Desktop/mobile inspection and Chromium diagnostics PASS |
| Contracts | Canonical public/render YAML, generated TypeScript schema, 50-operation Spring runtime parity | Drift, OpenAPI validation, and client check PASS |
| Persistence | Relational revision ledger plus pgvector chunk/snapshot schema | Flyway/PostgreSQL/pgvector integration PASS |
| AI and feedback | Explicit LIVE/REPLAY, no fallback, immutable candidate compare/promote/reject | 100-replay, LIVE failure, and proposal evidence PASS |
| Governance | Four roles, legal transitions, gates, acknowledgements, approval separation | Role and transition evidence PASS |
| Export | Approved-revision DOCX/XLSX/manifest with checksums, partial failure, and retry | Renderer, storage, integrity, and download evidence PASS |
| Traceability | Revision, source, retrieval, feedback, gate, approval, export, and audit lineage | Manifest, citation, manual-revision, and trace evidence PASS |
| Runtime | PostgreSQL/pgvector, MinIO, Spring, renderer, one Angular app; no Neo4j | Compose validation and service health PASS |
| Stream Studio | Typed drafts, immutable templates/proposals, safe runtimes, duplication, web views, dashboard, and contextual help | Spring, Angular, browser, API, and visual evidence PASS |
| Browser evidence | Static validator owns 418 unique IDs across routes, operations, roles, transitions, requirements, scenarios, and success criteria | Executed validator: 418/418 PASS |

Retirement details are recorded in
`specs/003-offer-generation/retirement-inventory.md`. The verified feature evidence and residual
deployment/platform risks are recorded in `specs/004-ai-stream-studio/verification.md`.
