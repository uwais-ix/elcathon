# Phase 0 Research: Traceable Offer Generation

**Feature**: `003-offer-generation`
**Date**: 2026-07-10

This document records the decisions that remove technical ambiguity from the implementation
plan. The feature specification remains the authority for product behavior.

## 1. Product Surface And API Contract

**Decision**: `apps/frontend-vibe` is the only product frontend. A checked-in OpenAPI 3.0
contract generates the TypeScript schema in `packages/api-client`. Spring implements the same
contract with annotated MVC endpoints and proves parity against its runtime Springdoc document;
generated Spring interface/delegate code is not used. Spring Boot is the only public
browser-facing backend.

**Rationale**: One UI and one transport model prevent drift between browser code and the public
contract. `openapi-typescript` keeps frontend schemas reproducible, while the runtime Spring parity
test checks the service that actually starts without adding generated server indirection. OpenAPI
3.0 remains compatible with the selected Springdoc and TypeScript tooling.

**Alternatives considered**:

- Keep both Angular applications: rejected because route and model behavior already diverge.
- Keep handwritten clients: rejected because runtime contract errors are currently hidden until
  browser execution.
- Expose FastAPI to the browser: rejected because it would split authorization and business
  ownership.

## 2. Bounded Contexts And Code Organization

**Decision**: Keep Offer Definition, Source Intake/Retrieval, Offer Execution, Governance, Export,
and Identity/Audit as logical ownership boundaries inside one compact `v1` vertical slice. The
public adapter, application workflow, persistence ledgers, identity, integrations, and shared
cross-cutting concerns are separate packages. Split application services by bounded context only
when the compact workflow facade develops independent change or transaction boundaries.

**Rationale**: These boundaries follow the lifecycle and establish one owner for each invariant.
The compact package layout matches the first-stream implementation and avoids directory structure
that implies abstractions the vertical slice does not need. It remains one Spring process.

**Alternatives considered**:

- Split each context into a network service now: rejected because it adds operational failure
  modes without a demonstrated scale need.
- Continue with the retired broad `admin`, `run`, and central prototype `integration` packages:
  rejected because they mixed fabricated demo state with governed lifecycle rules.
- Adopt a generic workflow engine: rejected because the first lifecycle is explicit and small
  enough to enforce as typed application transitions.

## 3. Authoritative Persistence Model

**Decision**: Use a relational revision ledger in PostgreSQL. Immutable evidence is stored as
append-only rows, while the `offers` row holds an optimistic-locking projection of current state
and active revision. PostgreSQL constraints and partial unique indexes protect one active
revision, immutable published versions, and idempotent commands.

**Rationale**: The feature requires durable lineage and fast current-state queries, but it does
not require reconstructing every aggregate exclusively from an event stream. A relational ledger
provides transactional invariants, queryability, and a simpler migration path from current JPA
data.

**Alternatives considered**:

- Full event sourcing: rejected as outside scope and unnecessary for current reconstruction
  requirements.
- Mutable aggregate rows only: rejected because they lose the evidence needed for review and
  audit.
- Neo4j as authoritative storage: rejected because relational ownership plus explicit joins and
  indexes covers the required lineage.

## 4. Migration From The Existing Demo Schema

**Decision**: Add forward-only Flyway migrations for the canonical model. Migrate existing
domain and stream catalog data into draft or published stream definitions only when it can be
validated. Retain old run, artifact, gate, feedback, suggestion, training, calculation, and audit
tables as legacy read-only data during the feature rollout; do not present them as governed
evidence. Remove them only in a separately reviewed cleanup migration.

**Rationale**: Existing free-text traces and fixture artifacts cannot be converted into truthful
citations or approvals. Preserving them avoids destructive migration while preventing fabricated
lineage.

**Alternatives considered**:

- Rewrite old rows into the new ledger: rejected because required provenance is absent.
- Drop and recreate the database: rejected because it is destructive and violates the history
  policy.
- Keep both old and new APIs active: rejected because it would preserve two meanings of offer
  state.

## 5. Sources, Retrieval, And Citations

**Decision**: Spring receives source uploads, computes SHA-256 while streaming to an
S3-compatible object-storage port, and creates immutable source versions. Extraction creates
ordered source chunks with structured locators. PostgreSQL `pgvector` stores a versioned embedding
for each source ordinal and model key. Retrieval persists the complete eligible source-version list,
materializes only that model-scoped subset, and applies exact cosine ranking with deterministic
tie-breaks. It then freezes query identity, supported configuration, model key, rank, similarity,
locator, and supporting text in an immutable attempt snapshot before generation and citations.

**Rationale**: This keeps binary ownership provider-neutral, makes replacement versioned, and
allows every generated claim to reference the exact source bytes and extracted location used.
Retrieval snapshots and the supported configuration registry prevent later re-indexing or model
activation from changing historical meaning.

**Alternatives considered**:

- Store source files in PostgreSQL: rejected because object storage is the established binary
  boundary.
- Store citations as free text: rejected because they cannot be validated or traversed.
- Store only vector search queries: rejected because replay needs the exact retrieved chunks.

## 6. Generation Modes And Provider Boundary

**Decision**: Implement `LIVE` and `REPLAY` as separate adapters behind one generation port. The
command must name the mode. Live attempts pin the configured provider, model, parameters, prompt
version, skill version, and retrieval snapshot. Replay attempts pin a versioned replay package
and validate its expected input hash. Neither adapter may invoke the other.

**Rationale**: Separate adapters make silent fallback structurally difficult and keep test and
demo behavior reproducible. An attempt row is committed before external execution and is
completed in a later transaction with success or failure metadata.

**Alternatives considered**:

- A provider chain with fixture fallback: rejected because live failures would be disguised.
- One `fixture` provider value: rejected because replay is a governed execution mode, not a live
  provider.
- Persist only successful calls: rejected because failures and retries are required evidence.

## 7. Asynchronous Work And Idempotency

**Decision**: Source processing, generation, gate evaluation, and export use persisted attempt
records and asynchronous application workers inside Spring. Commands accept an
`Idempotency-Key`; a unique actor, command type, aggregate, and key receipt stores the request
hash and resulting resource. Polling is the release transport; WebSocket notifications may be
added later but are not authoritative.

**Rationale**: Persist-before-execute guarantees visible status across refreshes. Idempotency
prevents duplicate work after browser retries while still requiring an explicit new key for a
business retry, which creates a new attempt.

**Alternatives considered**:

- In-memory asynchronous callbacks: rejected because state is lost on restart.
- A queue service in the first slice: rejected because it is an unapproved runtime and polling
  with database-backed work is sufficient for the pilot.
- Reuse the same attempt on retry: rejected because the requirements require immutable attempts.

## 8. Feedback And Revision Decisions

**Decision**: Feedback is immutable and targets a revision plus optional content unit. Applying
feedback starts a new generation attempt from that base. Success creates a `CANDIDATE` revision.
A Reviewer compares structured content, citations, unsupported content, and gates, then appends a
promotion or rejection decision with a reason. Promotion uses optimistic concurrency against the
expected active revision; a candidate from an older base is marked stale.

**Rationale**: Candidate generation produces a reviewable feedback loop without overwriting the
base or turning one offer's feedback into global behavior.

**Alternatives considered**:

- Edit the active revision in place: rejected because history and reproducibility are lost.
- Auto-promote a successful regeneration: rejected because it bypasses review.
- Feed accepted comments into a global prompt immediately: rejected because evaluation and Admin
  promotion are required for reusable assets.

## 9. Workflow, Authorization, And Separation Of Duties

**Decision**: Spring Security validates bearer JWT authentication in normal runtime and maps the
subject to active database role assignments. The server authorizes every command for Author,
Reviewer, Approver, or Admin. Approval checks the actor against revision authorship and promotion
decisions even when the actor holds several roles. A test-only authentication adapter supplies
deterministic principals under the isolated E2E profile and cannot start in production.

**Rationale**: UI guards improve usability but cannot protect governed transitions. Actor-level
checks implement separation of duties rather than assuming roles are mutually exclusive.

**Alternatives considered**:

- Client-only authorization: rejected because requests can bypass the browser.
- One role per user: rejected because it does not satisfy actor-level separation.
- Trust arbitrary actor headers in every profile: rejected as unsafe.

## 10. Gates And Approval

**Decision**: Published stream versions contain immutable gate definitions. Evaluation produces
an attempt plus one immutable result per definition for a specific revision. Blocking failures
prevent approval. Advisory failures require a separate Reviewer acknowledgement and reason.
Approval and rejection are append-only decisions; no new revision inherits them.

**Rationale**: Revision-specific evidence prevents stream or content changes from reusing stale
governance outcomes.

**Alternatives considered**:

- Mutable gate status on an offer: rejected because it is not reproducible.
- Admin waiver for blocking gates: rejected by the feature scope.
- Treat approval as a status flag: rejected because decision identity and reason are required.

## 11. Deterministic DOCX And XLSX Export

**Decision**: Spring validates approval, builds a canonical render payload, computes its hash,
and calls FastAPI once for each DOCX or XLSX deliverable. FastAPI receives no business command;
it renders bytes and returns bytes plus SHA-256 and renderer metadata. It must remove ambient
time and randomness from file content, fix OOXML core properties, sort unordered input, and
canonicalize ZIP member order and timestamps. Spring verifies the returned hash, stores the bytes
through its S3-compatible port, and creates the JSON traceability manifest itself.

**Rationale**: Spring retains governance and storage ownership while FastAPI remains a
deterministic renderer. Separating generated-at audit metadata from document content permits
stable checksums for an identical approved payload, renderer, and template.

**Alternatives considered**:

- Let FastAPI decide gates or load database state: rejected because it duplicates business
  ownership.
- Let FastAPI persist directly to MinIO: rejected because it makes export persistence
  non-transactional from Spring's perspective.
- Include current timestamps in generated files: rejected because checksums would change.
- Return fabricated links after renderer failure: rejected because failures must stay visible.

## 12. Object Storage Contract

**Decision**: All binary writes go through a Spring object-storage port expressed in bucket,
object key, content type, length, checksum, and stream operations. The AWS SDK S3 adapter supports
MinIO locally and any compatible deployment provider. Database rows store provider-neutral
object references and integrity metadata, never MinIO-specific URLs.

**Rationale**: This keeps business records portable and prevents expiring or environment-specific
URLs from becoming authoritative state.

**Alternatives considered**:

- Persist public download URLs: rejected because they expire and vary by environment.
- Couple domain entities to AWS SDK types: rejected because it leaks infrastructure concerns.
- Keep generated bytes only in the database: rejected because they are binary assets.

## 13. Canonical Angular Workflow

**Decision**: Build route-level feature areas for stream catalog, offer list/create, source
intake, revision workspace, comparison, governance, exports, traceability, and governed Admin
configuration. Use signals or `AsyncPipe` for view state, generated client types for transport,
reactive forms for commands, semantic controls, route/role guards, and a shared operation-status
pattern. Retire graph, blueprint, flow-demo, training, fabricated document-viewer, and crafted-app
routes from the release surface.

**Rationale**: The interface should expose persisted business state and recovery actions, not
local diagrams or placeholder success. Angular change detection and request errors become
explicit component state.

**Alternatives considered**:

- Patch only current smoke pages: rejected because they model a fixture run rather than the
  approved lifecycle.
- Preserve all demo routes as hidden pages: rejected because active routes are part of the 100%
  evidence contract and can still misrepresent product behavior.
- Maintain frontend-specific DTOs: rejected because they reintroduce contract drift.

## 14. Automated Evidence And Coverage

**Decision**: Maintain a generated-or-validated manifest of every acceptance obligation, active
route state, role journey, public API operation, and user-visible transition. Playwright tests
must map to every row and the release check fails for an unmapped, skipped, focused, quarantined,
or failed row. UI tests fail on unexpected page errors, console errors, and failed requests.
API tests use isolated seeded data and verify durable state and prohibited mutation. Source-code
coverage remains separate and begins with regression floors grounded in the measured implementation:
Angular 15% statements, 15% branches, 6% functions, and 13% lines; Spring 80% lines and 60%
branches; FastAPI 90% lines and 80% branches. Floors may ratchet upward but never substitute for
the 321/321 executed Playwright evidence result.

**Rationale**: This gives an auditable meaning to 100% Playwright coverage while retaining unit
coverage as a different engineering signal.

**Alternatives considered**:

- Report Playwright-instrumented JavaScript line coverage as 100%: rejected because it excludes
  backend behavior and does not prove requirements.
- Route-load smoke tests: rejected because they miss state, authorization, and failure outcomes.
- Live provider calls in release verification: rejected because deterministic verification must
  work without external credentials.

## 15. Verification Topology

**Decision**: Keep fast Spring behavior tests on H2 using `schema-test.sql`, then exercise the real
stateful boundary through Playwright against Compose PostgreSQL/pgvector and MinIO. The E2E Spring
profile runs the same Flyway migrations and S3 adapter as the product runtime. No Testcontainers
dependency is required for this feature.

**Rationale**: The four consolidated Spring test classes stay fast enough for local iteration and
cover command, authorization, idempotency, lineage, and failure behavior. The release suite already
owns deterministic process startup, database reset, role fixtures, fault injection, browser/API
assertions, and result evidence; putting the real PostgreSQL vector operator and MinIO boundary
there avoids a second container orchestration path while still proving production-specific
behavior.

**Alternatives considered**:

- H2 only: rejected because it cannot prove the pgvector extension, cosine operator/index,
  PostgreSQL immutability triggers, Flyway V1-V5, or the S3 adapter.
- Duplicate PostgreSQL/MinIO Testcontainers in every Spring test class: rejected because it adds
  startup cost and another lifecycle/configuration path without increasing release coverage.
- Mock object storage in Playwright: rejected because checksum, partial export, download, and retry
  requirements cross the real object boundary.

## 16. Delivery Sequence

**Decision**: Implement the feature as vertical slices that leave the canonical path executable:

1. Contract, generated client, security principal, stream version, offer, and source version.
2. Deterministic replay ingestion, retrieval snapshot, generation attempt, revision, content, and
   citation inspection.
3. Feedback, candidate generation, structured comparison, and promote/reject decisions.
4. Gate evaluation, advisory acknowledgement, separation-of-duties approval, and audit trace.
5. Deterministic DOCX/XLSX rendering, object storage, manifest, download, and retry.
6. Live provider adapter, migration/retirement cleanup, exhaustive evidence matrix, and runtime
   hardening.

**Rationale**: Each slice demonstrates user value and adds tests around the same growing
source-to-export path. The complete release still requires every slice and all acceptance
evidence.

**Alternatives considered**:

- Implement backend layers in isolation: rejected because integration failures would be deferred.
- Start with export before revision governance: rejected because export would have no valid input.
- Treat later slices as optional: rejected because they are required by the approved feature.

## Resolved Unknowns

All planning unknowns are resolved. The plan contains no `NEEDS CLARIFICATION` item. Product
decisions that would change these conclusions require a feature-spec and constitution update
before implementation.
