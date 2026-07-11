# Architecture

## Document Status

This document describes the approved target architecture for
`003-offer-generation`. It is not a statement that the current prototype already
implements the target. The migration gaps and phases below are part of the architecture.

The first supported stream is:

```text
domain: light
stream: light_maintenance_response
required deliverables: reviewed web offer, DOCX, XLSX, traceability manifest
```

The web offer is the primary authoring and review representation. DOCX, XLSX, and the
manifest are final outputs produced from one approved web-offer revision.

## Target System Context

```mermaid
flowchart LR
  Browser[Browser]
  UI[Canonical Angular UI<br/>frontend-vibe]
  Client[Generated TypeScript client<br/>from Spring OpenAPI]

  subgraph Spring[Spring Boot Offer Engine]
    Definition[Offer Definition]
    Intake[Source Intake and Retrieval]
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
     -> GenerationAttempt
        -> OfferRevision
           -> ContentUnit -> Citation -> SourceVersion locator
           -> Feedback -> GenerationAttempt -> CandidateRevision
           -> GateEvaluation(s)
           -> ApprovalDecision
           -> ExportAttempt -> ExportAsset(s) -> TraceabilityManifest

Every mutation/failure/decision -> AuditEvent
```

Published definitions and historical evidence are immutable. Retrying creates another
attempt. Revising creates another revision. Replacing a source creates another source
version. Promotion changes the current pointer through an audited, concurrency-checked
transition; it does not rewrite prior records.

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

- `LIVE` calls the configured Spring AI provider. Provider or validation failure records a
  failed live attempt and produces no successful revision.
- `REPLAY` reads an integrity-checked, versioned package and makes no live model call.
  Identical versions and inputs produce identical normalized output and trace identifiers.
- Neither mode silently changes to the other.
- Each attempt retains mode, provider/model where applicable, prompt/skill/replay versions,
  stream and input identifiers, timing, usage metadata, citations, output identity, status,
  and failure detail.

## Export Contract

Spring authorizes and orchestrates export. It sends FastAPI a resolved render payload that
already identifies the approved revision, content, deliverable definition, template, and
renderer version. FastAPI returns rendered bytes and manifest metadata; Spring validates
and stores them through the S3-compatible interface.

An export package is current only when the reviewed web offer, DOCX, XLSX, and manifest all
reference the same approved revision and all integrity checks pass. Partial output remains
historical evidence but is never presented as complete. A retry creates a new attempt.

## Contract And Interface Policy

- Spring OpenAPI is the public HTTP contract.
- `packages/api-client` is generated from that contract and consumed by the canonical UI.
- The Spring-to-FastAPI render contract is versioned and contract-tested independently.
- Errors use stable codes and actionable details; missing resources and invalid routes are
  not reported as generic server failures.
- Long-running intake, generation, gate, and export work exposes persisted status and can
  be resumed without duplicate commands.
- UI success state comes only from durable backend evidence.

## Release Evidence

Playwright provides release evidence for every acceptance obligation, active route, role
journey, public API operation, governed transition, failure branch, and fixed frontend
regression. The target is 100 percent mapped behavioral coverage, not 100 percent source
line coverage. No skipped, focused, quarantined, or unexpectedly pending test contributes
to release evidence.

Backend, renderer, contract, and component tests remain required below the browser layer.
See ADR-0019 and the feature evidence matrix for the complete definition.

## Current Prototype Gaps

As of 2026-07-10, the checked-in prototype has meaningful scaffolding but is not the target
offer generator.

| Area | Current gap | Target disposition |
| --- | --- | --- |
| Product UI | Two Angular apps with divergent DTOs and behavior | Consolidate on `frontend-vibe`; retire `frontend-crafted` |
| API client | Frontends maintain local transport shapes | Generate and enforce `packages/api-client` |
| Workflow data | Runs and artifacts do not form a reconstructable revision ledger | Add immutable version, attempt, revision, citation, decision, and asset records |
| AI | Fixture output can silently replace live failure | Add explicit `LIVE`/`REPLAY`; remove fallback |
| Feedback | Ratings and suggestions do not create governed candidates | Regenerate, compare, explicitly promote or reject |
| Governance | Prototype roles and pending gates do not enforce the lifecycle | Enforce four roles, transitions, gates, and separation of duties server-side |
| Export | Spring/FastAPI contracts diverge and fallback metadata can look successful | Use the versioned deterministic contract and fail honestly |
| Traceability UI | Prototype graph/flow/viewer screens can show local or fabricated data | Remove or rebuild only against authoritative records |
| Runtime | Compose and CORS still include the crafted app and optional Neo4j | Remove them from the active topology after migration |
| Browser tests | Smoke coverage is duplicated across two projects and misses most behavior | Implement ADR-0019 evidence against one frontend |

## Migration Phases

1. **Freeze contracts and evidence**: complete the feature plan, data model, OpenAPI/render
   contracts, state-transition table, and requirement-to-test matrix.
2. **Consolidate the product surface**: stabilize `frontend-vibe`, generate its API client,
   migrate useful presentation, remove fabricated routes, then retire `frontend-crafted`.
3. **Build the ledger and execution path**: add stream/source versions, attempts, revisions,
   citations, explicit modes, persistence, and idempotent asynchronous status.
4. **Add governed feedback and approval**: implement comparison, promotion/rejection, gates,
   four-role authorization, separation of duties, and append-only audit evidence.
5. **Complete deterministic export**: align Spring/FastAPI contracts and produce the DOCX,
   XLSX, and traceability manifest from the approved revision.
6. **Prove and remove**: run complete Playwright evidence, contract/integration tests, remove
   deprecated frontend/runtime paths, and refresh GitNexus before release.

Each phase must keep current gaps visible. Documentation may describe a target capability
as implemented only after its automated evidence passes.
