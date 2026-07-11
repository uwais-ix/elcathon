<!--
Sync Impact Report
- Version change: 1.0.0 -> 2.0.0
- Modified principles:
  - Contract-First Vertical Slices -> Contract-First Single Product Surface
  - Component Boundaries Stay Explicit -> Explicit Ownership And One Source Of Truth
  - Runnable Skeleton Before Deep Implementation -> Immutable Revisions And Reproducibility
  - Traceability And Quality Gates -> Honest AI And Feedback Loops
  - Cross-Platform Local Runtime -> Cross-Platform, Secure Runtime
- Added principles:
  - Governed Lifecycle And Separation Of Duties
  - Executable Quality Proof
  - Approved Deterministic Export
- Removed:
  - Dual production frontends
  - Silent fixture fallback
  - Neo4j as an active release component
  - Skeleton-first delivery without a real source-to-export path
- Templates:
  - .specify/templates/plan-template.md: updated
  - .specify/templates/spec-template.md: updated
  - .specify/templates/tasks-template.md: updated
- Follow-up documentation:
  - README.md, architecture/runtime docs, wiki architecture pages, and superseding ADRs
    are tracked by feature 003-offer-generation.
-->

# Elcathon Constitution

## Core Principles

### I. Contract-First Single Product Surface

Every capability MUST start with its public contract, internal service contract, persistence
ownership, failure behavior, and automated evidence. Spring Boot owns the public API contract.
The canonical Angular application MUST consume a generated client from that contract and MUST
NOT maintain parallel handwritten transport models. FastAPI consumes a separately versioned
internal rendering contract. Contract changes MUST be versioned, tested, and propagated before
consumers are changed.

### II. Explicit Ownership And One Source Of Truth

Spring Boot owns offer orchestration, authorization, AI execution, retrieval, calculations,
gates, approvals, audit, and export coordination. PostgreSQL with pgvector owns authoritative
business state, embeddings, and the revision ledger. Provider-neutral S3-compatible object
storage owns uploaded and generated binaries; MinIO is the local implementation only. FastAPI
renders resolved DOCX and XLSX payloads deterministically and owns no business decisions or
durable business state. The canonical Angular application owns the human workflow. A gateway,
queue, second product frontend, graph database, or alternative write model requires a superseding
ADR and a demonstrated product need.

### III. Immutable Revisions And Reproducibility

Published stream versions, resource versions, generation attempts, artifact revisions, feedback,
gate evaluations, approval decisions, and export manifests MUST be immutable. Corrections create
new revisions; they never overwrite accepted history. Every artifact revision MUST be reproducible
from pinned stream, template, prompt, skill, model, source, retrieval, and calculation versions.
Every binary MUST have a checksum. Every promotion, rejection, approval, and export MUST identify
the actor, source revision, timestamp, and reason.

### IV. Honest AI And Feedback Loops

Live AI and deterministic replay are explicit execution modes. A live failure MUST remain a
visible failure and MUST NOT silently produce replay or fixture output. Each generation attempt
records its mode, provider, model, prompt and skill versions, input hashes, retrieval citations,
timing, token metadata when available, output, and failure details. Feedback creates a new
candidate revision. A reviewer compares revisions and explicitly promotes or rejects the
candidate. Feedback MUST NOT immediately change global model behavior; reusable examples,
templates, or skills require evaluation and Admin promotion.

### V. Governed Lifecycle And Separation Of Duties

Offers follow guarded lifecycle transitions covering source intake, ingestion, generation,
review, gate evaluation, approval, export, completion, and failure. The first release enforces
Author, Reviewer, Approver, and Admin capabilities. Authors create and revise offers; Reviewers
resolve feedback and gate outcomes; Approvers approve eligible revisions; Admins publish stream
configuration and governed learning assets. An actor MUST NOT approve an offer revision they
authored. Export MUST use a frozen approved revision and MUST be rejected while required gates
are unresolved or failed.

### VI. Executable Quality Proof

A feature is incomplete until its requirements and contracts have executable evidence. Every
functional requirement, acceptance scenario, active user route, role-specific critical journey,
public API operation, and governed lifecycle transition MUST map to an automated test. End-to-end
tests MUST assert meaningful outcomes, persisted state, traceability, downloads, and expected
failure behavior; generic page-presence selectors are insufficient. Test runs MUST use isolated,
deterministic data and fail on unexpected browser errors, console errors, or network failures.
Source-code coverage is reported separately with explicit thresholds and MUST NOT be presented as
a substitute for requirement or journey coverage.

One hundred percent Playwright coverage means that every in-scope acceptance scenario, active
canonical frontend route, role-specific critical journey, user-visible governed transition, and
public API operation has mapped executable evidence with no skipped or unmapped row. Each active
route MUST cover its specified success, loading, empty, denial, and failure behavior. Every
frontend defect fix MUST add a regression test.

### VII. Approved Deterministic Export

Export is the final stage and MUST consume an explicitly promoted, approved revision. Spring Boot
resolves the complete immutable render payload; FastAPI makes no AI, gate, approval, or business
decision. Identical approved payload, renderer version, and template version MUST produce stable
content and checksums. Every export persists its revision, renderer and template versions, files,
checksums, status, actor, and traceability manifest. Failure MUST remain visible and MUST NOT
fabricate a file or alter approval. Deliverables are defined by the pinned stream version; the
first `light_maintenance_response` version requires DOCX, XLSX, and a traceability manifest.

### VIII. Cross-Platform, Secure Runtime

The supported local runtime MUST work on Linux, WSL, and Windows. Stateful dependencies run in
Docker Compose; Java, Python, and Angular processes may run natively for reliable hot reload.
Committed paths and fixtures MUST be Windows-safe. Secrets MUST come from environment or secret
stores and MUST NOT be committed. Health checks, service ports, profiles, and environment
variables MUST be consistent across task automation, Compose, CI, and documentation.
Deterministic replay verification MUST not require an external AI provider or production secrets.

## Technology Constraints

- Java 21 and Spring Boot implement the Offer Engine in `apps/api-spring`.
- Angular 21, PrimeNG, and the shared Catppuccin tokens implement the single canonical frontend
  in `apps/frontend-vibe`.
- `apps/frontend-crafted` is a retirement source for selected visual patterns, not a product
  runtime.
- FastAPI implements deterministic document rendering in `apps/docgen-fastapi`.
- PostgreSQL with pgvector is authoritative for business state, revision history, and retrieval.
- The application uses a provider-neutral S3-compatible object-storage contract; MinIO is local
  infrastructure only.
- One configured live AI provider and deterministic replay are supported execution modes.
  Automatic provider or fixture fallback is prohibited.
- Neo4j, generic blueprint execution, and fabricated graph views are outside the active release
  architecture.
- Playwright is the browser and API end-to-end framework; component stacks retain focused unit and
  integration tests.
- GitHub Actions is the CI runner. SpecKit controls scope and GitNexus is refreshed after material
  architecture or implementation changes.

## Development Workflow

1. Create or update the relevant SpecKit feature before changing scope.
2. Define user journeys, state transitions, data lineage, contracts, and the evidence matrix before
   implementation.
3. Write a failing contract, integration, or end-to-end test for each behavior change before its
   implementation.
4. Use isolated worktrees with disjoint write scopes for parallel lanes.
5. Generate API clients from the authoritative contract; do not hand-copy transport types.
6. Update owner documentation, ADRs, and `docs/wiki/**` in the same change as behavior.
7. Run focused component checks, the isolated integration suite, the complete Playwright evidence
   matrix, and cross-platform configuration validation before merge.
8. Refresh GitNexus and inspect the change impact before integration.

## Governance

This constitution overrides ad hoc implementation preferences. Architecture changes require a
SpecKit amendment, an ADR, and synchronized updates to `docs/architecture.md`,
`docs/wiki/Architecture.md`, and
`/home/uwaisix/workspace/projects/elcathon/decisions.md`.

Amendments MUST document the changed principle, rationale, migration impact, dependent artifacts,
and remaining cleanup. Versioning follows semantic versioning: MAJOR for incompatible governance
or architecture changes, MINOR for new principles or materially expanded obligations, and PATCH
for non-semantic clarification. Every implementation plan MUST pass the Constitution Check before
research and again after design. Any temporary exception MUST be explicit in the plan Complexity
Tracking table and approved before implementation.

**Version**: 2.0.0 | **Ratified**: 2026-07-08 | **Last Amended**: 2026-07-10
