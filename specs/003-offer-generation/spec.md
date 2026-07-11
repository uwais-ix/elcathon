# Feature Specification: Traceable Offer Generation

**Feature Branch**: 003-offer-generation
**Created**: 2026-07-10
**Status**: Release verified
**Input**: Build a working offer generator with governed AI feedback loops, immutable
revisions, source traceability, stream-defined deliverables, and complete automated
acceptance evidence.

## Product Scope

The product provides one canonical interface for creating, reviewing, approving, and
exporting offers. A published stream version defines its required source inputs, generation
policy, citation rules, gates, and deliverables.

The first supported stream, light_maintenance_response, requires:

1. A reviewed web offer.
2. A DOCX deliverable generated from the approved web offer.
3. An XLSX deliverable generated from the approved web offer.
4. A machine-readable traceability manifest.

The web offer is the primary authoring and review format. Export is the final lifecycle
stage and may occur only after review, gate evaluation, and approval.

## User Scenarios & Testing

### User Story 1 - Generate a Source-Grounded Offer (Priority: P1)

As an Author, I want to create an offer from a published stream version and verified
source material so that I receive a useful draft whose claims can be traced to their origins.

**Why this priority**: This is the core product value and provides a usable offer before
administrative expansion.

**Independent Test**: Using a published stream and curated source files, an Author can
create an offer, run generation in deterministic replay mode, and inspect the resulting
web offer and its citations.

**Acceptance Scenarios**:

1. **US1-AS1**: **Given** a published light_maintenance_response stream version,
   **When** an Author creates an offer, **Then** the offer is permanently pinned to that
   exact stream version and its required deliverables.
2. **US1-AS2**: **Given** an offer without all mandatory source inputs, **When** the
   Author attempts generation, **Then** generation is blocked and the missing or failed
   inputs are identified.
3. **US1-AS3**: **Given** valid source inputs whose processing is complete, **When** the
   Author selects replay mode and starts generation, **Then** an attempt is recorded before
   execution and the interface clearly identifies replay mode.
4. **US1-AS4**: **Given** a successful generation attempt, **When** the result is opened,
   **Then** the Author sees a structured web offer, its revision identity, generation
   status, and source-grounded content units.
5. **US1-AS5**: **Given** a sourced claim or structured row, **When** the Author opens its
   citation, **Then** the source version, precise location, supporting excerpt, and source
   integrity identifier are visible.
6. **US1-AS6**: **Given** content for which no supporting source was found, **When** the
   offer is displayed, **Then** the content is explicitly marked unsupported rather than
   presented as sourced fact.
7. **US1-AS7**: **Given** a source is replaced after an offer revision exists, **When**
   the replacement is accepted, **Then** a new source version is created and historical
   revisions continue to reference the original.
8. **US1-AS8**: **Given** generation fails, **When** the Author reviews the attempt,
   **Then** the failure is visible, no successful revision is fabricated, and a retry
   creates a separate attempt.
9. **US1-AS9**: **Given** an Author makes a direct content correction, **When** it is
   saved, **Then** a new manual revision is created with its author, reason, parent
   revision, and citation changes recorded.

---

### User Story 2 - Improve an Offer Through AI Feedback (Priority: P1)

As a Reviewer, I want structured feedback to create an immutable candidate revision so
that improvements can be compared and accepted without losing prior work.

**Why this priority**: The governed feedback loop is the principal product differentiator.

**Independent Test**: Starting with one generated revision, a Reviewer can submit targeted
feedback, receive a candidate revision, compare it with its base, and explicitly promote
or reject it.

**Acceptance Scenarios**:

1. **US2-AS1**: **Given** an existing revision, **When** a Reviewer submits feedback,
   **Then** it identifies the target revision, content unit, category, severity, requested
   change, and expected outcome.
2. **US2-AS2**: **Given** valid feedback, **When** regeneration starts, **Then** a new
   generation attempt is created against the selected base and the base remains unchanged.
3. **US2-AS3**: **Given** successful feedback regeneration, **When** the attempt completes,
   **Then** a candidate revision links to its base, feedback, sources, and attempt.
4. **US2-AS4**: **Given** a candidate and base revision, **When** comparison opens,
   **Then** content, citation, unsupported-content, and gate-result changes are shown.
5. **US2-AS5**: **Given** an acceptable candidate, **When** the Reviewer promotes it with
   a reason, **Then** it becomes active and the previous active revision remains in history.
6. **US2-AS6**: **Given** an unacceptable candidate, **When** the Reviewer rejects it with
   a reason, **Then** it remains traceable but cannot proceed to approval.
7. **US2-AS7**: **Given** an attempt started from an older base while another revision was
   promoted, **When** it completes, **Then** its candidate is marked stale and requires
   explicit review.
8. **US2-AS8**: **Given** feedback regeneration fails, **When** the Reviewer inspects the
   feedback, **Then** the failed attempt remains attached while all prior revisions remain
   usable.
9. **US2-AS9**: **Given** accepted feedback, **When** an unrelated offer is generated,
   **Then** the feedback has not silently changed global generation behavior.

---

### User Story 3 - Evaluate, Approve, and Export (Priority: P1)

As an Approver, I want to approve only a reviewed revision that satisfies its stream gates
so that final deliverables come from a controlled and accountable version.

**Why this priority**: A draft has limited business value until it can pass governance and
produce a trusted offer package.

**Independent Test**: Starting from a promoted revision, the system evaluates gates,
enforces separation of duties, records approval, and produces the required package.

**Acceptance Scenarios**:

1. **US3-AS1**: **Given** a promoted revision, **When** gates are evaluated, **Then** each
   result is tied to that revision, stream version, gate definition, inputs, and time.
2. **US3-AS2**: **Given** a failed blocking gate, **When** approval is attempted, **Then**
   approval and export are blocked and every reason is shown.
3. **US3-AS3**: **Given** advisory warnings only, **When** an Approver acknowledges each
   warning with a reason, **Then** approval may proceed if all blocking gates pass.
4. **US3-AS4**: **Given** all blocking gates pass, **When** an eligible Approver approves,
   **Then** an immutable approval decision is attached to that exact revision.
5. **US3-AS5**: **Given** an Approver authored or promoted the revision, **When** that
   person attempts approval, **Then** the action is rejected even if multiple roles are held.
6. **US3-AS6**: **Given** an approved revision, **When** final export begins, **Then** it
   uses only that revision and the deliverable definitions pinned by its stream version.
7. **US3-AS7**: **Given** a successful first-stream export, **When** the package is
   inspected, **Then** it contains DOCX, XLSX, and traceability manifest deliverables with
   verifiable integrity identifiers.
8. **US3-AS8**: **Given** any required deliverable fails, **When** export finishes,
   **Then** the offer is not complete, successful assets remain traceable, and no placeholder
   output is reported.
9. **US3-AS9**: **Given** a failed export, **When** an authorized retry occurs, **Then**
   a new export attempt is created and prior attempts remain unchanged.
10. **US3-AS10**: **Given** another revision is promoted after approval, **When** its state
    is viewed, **Then** earlier approval and exports remain historical but do not authorize it.
11. **US3-AS11**: **Given** all required deliverables were produced, **When** completion
    is calculated, **Then** the web offer, approval, DOCX, XLSX, and manifest all reference
    the same revision.

---

### User Story 4 - Audit an Offer End to End (Priority: P1)

As an authorized user, I want to reconstruct why every offer value and decision exists so
that the offer is defensible during review, approval, and later audit.

**Why this priority**: Traceability is a core business outcome, not optional reporting.

**Independent Test**: A completed seeded offer can be reconstructed from stream version
and sources through attempts, revisions, feedback, gates, approval, and export.

**Acceptance Scenarios**:

1. **US4-AS1**: **Given** a generated content unit, **When** its trace opens, **Then** the
   user can navigate to citations, generation attempt, revision, and applicable feedback.
2. **US4-AS2**: **Given** an attempt, **When** its trace is inspected, **Then** mode,
   versioned configuration, input identifiers, outcome, timing, usage metadata, and failure
   details where applicable are visible.
3. **US4-AS3**: **Given** revision history, **When** it is inspected, **Then** lineage,
   promotion, rejection, and responsible actors appear chronologically.
4. **US4-AS4**: **Given** a completed offer, **When** its manifest is inspected, **Then**
   it identifies the offer, stream version, sources, attempts, revisions, citations, gates,
   approval, deliverables, and integrity identifiers.
5. **US4-AS5**: **Given** a recorded decision, **When** its audit entry opens, **Then**
   the actor or accountable process, time, entity, correlation identity, outcome, and reason
   are visible.
6. **US4-AS6**: **Given** a historical record, **When** modification or deletion is
   attempted, **Then** it remains immutable and any correction creates new evidence.

---

### User Story 5 - Use Explicit Live or Replay Execution (Priority: P2)

As an Author or Reviewer, I want AI execution mode to be explicit and reproducible so
that demonstrations, tests, failures, and live-provider behavior cannot be confused.

**Why this priority**: Trust requires visible execution provenance and predictable failure.

**Independent Test**: The same replay package produces identical normalized output while
an injected live failure never returns replay content.

**Acceptance Scenarios**:

1. **US5-AS1**: **Given** a generation form, **When** no mode is selected, **Then**
   generation cannot start.
2. **US5-AS2**: **Given** live mode, **When** the provider succeeds, **Then** the attempt
   records the actual provider, model, configuration versions, usage metadata, and output
   integrity identifier.
3. **US5-AS3**: **Given** live mode, **When** the provider is unavailable or output is
   invalid, **Then** the attempt fails visibly and never switches to replay.
4. **US5-AS4**: **Given** replay mode and an identified package, **When** the same pinned
   inputs execute repeatedly, **Then** normalized output and trace identifiers match.
5. **US5-AS5**: **Given** replay mode, **When** its package or expected inputs are missing,
   **Then** the attempt fails and never invokes a live provider.
6. **US5-AS6**: **Given** any attempt, **When** its mode appears in workspace, history,
   comparison, or audit, **Then** the same immutable label is used everywhere.

---

### User Story 6 - Govern Stream Versions and Roles (Priority: P2)

As an Admin, I want immutable stream versions and enforceable role assignments so that
offers execute under known policies and duties remain separated.

**Why this priority**: Administration extends the product without weakening governance.

**Independent Test**: An Admin can publish a valid stream version, cannot mutate it
afterward, and protected actions follow the responsibility matrix.

**Acceptance Scenarios**:

1. **US6-AS1**: **Given** an incomplete draft stream version, **When** publication is
   attempted, **Then** it is blocked with every validation error identified.
2. **US6-AS2**: **Given** a valid draft, **When** an Admin publishes it, **Then** it becomes
   immutable and selectable for new offers.
3. **US6-AS3**: **Given** a published stream version, **When** a change is needed, **Then**
   a successor version is created rather than modifying it.
4. **US6-AS4**: **Given** an offer pinned to an older version, **When** a successor is
   published, **Then** the offer remains reproducible under the older version.
5. **US6-AS5**: **Given** a retired version, **When** a new offer is created, **Then** it
   cannot be selected while existing offers remain readable.
6. **US6-AS6**: **Given** a user lacks the required role, **When** a protected action is
   attempted, **Then** it is rejected, no business state changes, and the attempt is audited.
7. **US6-AS7**: **Given** an Admin role alone, **When** the Admin attempts to bypass review,
   gates, or approval, **Then** the action is rejected.

### Role Responsibilities

| Role | Permitted responsibilities |
|------|----------------------------|
| Author | Create offers, manage source versions, generate candidates, and submit revisions |
| Reviewer | Inspect citations, submit feedback, compare, promote or reject revisions |
| Approver | Review gate evidence and approve or reject eligible revisions |
| Admin | Manage identities, roles, stream drafts, configuration, publication, and retirement |
| Accountable system process | Execute generation, gates, and export while retaining the initiating actor |

Holding multiple roles does not override actor-level separation of duties.

### Roles And State Transitions

| Current state | Action | Allowed role | Next state | Failure behavior | Audit evidence |
|---------------|--------|--------------|------------|------------------|----------------|
| DRAFT | Submit required sources | Author | SOURCES_PROCESSING | Missing inputs listed | Source command |
| SOURCES_PROCESSING | Complete ingestion | System | READY_TO_GENERATE | Failed source identified | Processing outcome |
| READY_TO_GENERATE | Start generation | Author | GENERATING | Attempt recorded as failed | Generation attempt |
| GENERATING | Complete revision | System | IN_REVIEW | No revision on failure | Attempt outcome |
| IN_REVIEW | Submit feedback | Reviewer | GENERATING | Feedback retains failure | Feedback and attempt |
| IN_REVIEW | Promote candidate | Reviewer | GATES_PENDING | Stale/rejected candidate blocked | Promotion decision |
| GATES_PENDING | Complete gates | System/Reviewer | AWAITING_APPROVAL | Blocking failures shown | Gate evaluations |
| AWAITING_APPROVAL | Approve revision | Approver | APPROVED | Ineligible actor rejected | Approval decision |
| AWAITING_APPROVAL | Reject revision | Approver | CHANGES_REQUESTED | Reason required | Rejection decision |
| APPROVED | Start required exports | Approver/System | EXPORTING | Attempt remains failed | Export attempt |
| EXPORTING | Complete all deliverables | System | COMPLETE | Partial output not complete | Assets and manifest |
| Any nonterminal state | Retry failed operation | Authorized initiating role | Prior operation state | New attempt required | Retry correlation |
| APPROVED or COMPLETE | Promote newer revision | Reviewer | GATES_PENDING | Prior evidence stays historical | Promotion decision |

### Edge Cases

- A source finishes processing after generation was requested.
- A source checksum matches an already registered version.
- A source is replaced while generation or regeneration is running.
- A historical source cannot be read from object storage.
- A live provider times out after returning partial output.
- A live provider returns structurally valid but uncited content.
- A user retries after a timeout when the original command already succeeded.
- Two Reviewers submit feedback against the same base concurrently.
- A candidate completes after a different candidate was promoted.
- Gate configuration changes after an offer was created.
- Gate evaluation is interrupted or partially completes.
- A role is revoked during an active session.
- An approved revision is superseded before export completes.
- DOCX succeeds while XLSX or manifest generation fails.
- An unchanged export retry produces a different integrity identifier.
- A citation points to source evidence that no longer renders.
- Refreshing or resuming must not lose persisted workflow state.
- The interface must never show success for failed or incomplete work.

## Requirements

### Functional Requirements

#### Stream and Offer Governance

- **FR-001**: The system MUST provide all in-scope workflows through one canonical interface.
- **FR-002**: Admins MUST be able to define stream inputs, deliverables, generation and
  citation policies, gates, and versioned configuration references.
- **FR-003**: Publication MUST identify every invalid or missing stream definition.
- **FR-004**: Published stream versions MUST be immutable.
- **FR-005**: A published-stream change MUST create an explicitly linked successor.
- **FR-006**: Every offer MUST remain pinned to its selected stream version.
- **FR-007**: Retirement MUST prevent new selection without breaking existing offers.
- **FR-008**: The first stream MUST require a reviewed web offer, DOCX, XLSX, and manifest.
- **FR-009**: Completion MUST require every deliverable to reference one approved revision.

#### Sources and Generation

- **FR-010**: Every source MUST be versioned with an integrity identifier.
- **FR-011**: Source replacement MUST preserve historical references.
- **FR-012**: Required sources MUST be usable before generation starts, and concurrent source
  admission/completion MUST leave one correct readiness state.
- **FR-013**: Source-processing failures MUST be visible and actionable.
- **FR-014**: Users MUST explicitly select live or replay mode for each attempt.
- **FR-015**: Execution MUST NOT silently switch modes.
- **FR-016**: A generation attempt MUST exist and be atomically claimed before any external
  execution so duplicate worker delivery cannot repeat provider or storage work.
- **FR-017**: Every attempt MUST retain mode, provider/model where applicable, versioned
  configuration, input identifiers, timing, usage, citation summary, output identifier,
  status, and failure details. Its retrieval evidence MUST include the complete sorted eligible
  source-version set, query/input hashes, exact search/model configuration, and ranked immutable chunks.
- **FR-018**: Successful generation MUST create a new immutable revision.
- **FR-019**: Failed generation MUST NOT create or present a successful revision.
- **FR-020**: An intentional retry with a new idempotency key MUST create a new attempt; concurrent
  transport repetition with the same actor, key, operation, and request MUST return the first result.
- **FR-021**: Replay with identical package and inputs MUST produce identical normalized
  output and trace identifiers. Retrieval MUST rank only the eligible source/model scope, and a
  snapshot MUST remain verifiable through its supported historical configuration.

#### Citations and Traceability

- **FR-022**: Generated output MUST be organized into independently traceable units.
- **FR-023**: Each citation MUST identify an exact source version and precise locator.
- **FR-024**: Citations MUST retain enough context for support to be understood.
- **FR-025**: Users MUST navigate from content to citation evidence.
- **FR-026**: Unsupported content MUST be visibly distinguished.
- **FR-027**: Citation rules MUST be able to block progression.
- **FR-028**: Citations MUST be structured records, not free text.
- **FR-029**: An authoritative revision ledger MUST link offers, source versions, model-scoped source
  chunks, retrieval snapshots, attempts, revisions, feedback, gates, approvals, and exports with
  offer-scoped integrity.
- **FR-030**: Current state MUST be derivable without rewriting historical decisions.

#### Feedback and Revisions

- **FR-031**: Feedback MUST identify its revision and content target.
- **FR-032**: Feedback MUST capture category, severity, requested change, expected
  outcome, actor, and time.
- **FR-033**: Feedback regeneration MUST create a new attempt against the selected revision.
- **FR-034**: Successful regeneration MUST create a candidate linked to base and feedback.
- **FR-035**: Candidates MUST NOT become active automatically.
- **FR-036**: Reviewers MUST compare content, citation, unsupported-content, and gate changes.
- **FR-037**: Promotion and rejection MUST be explicit, reasoned Reviewer decisions.
- **FR-038**: Only one revision may be active while all history remains available.
- **FR-039**: A candidate from a non-current base MUST be marked stale.
- **FR-040**: Accepted feedback MUST NOT silently change global generation behavior.
- **FR-041**: A newly promoted revision MUST require fresh gates and approval.

#### Gates, Approval, and Export

- **FR-042**: Gate evaluations MUST be immutable and revision-specific.
- **FR-043**: The system MUST distinguish blocking and advisory gates.
- **FR-044**: Failed blocking gates MUST prevent approval and export.
- **FR-045**: Advisory warnings MUST require acknowledgement and reason.
- **FR-046**: Only a promoted revision with completed gates may enter approval.
- **FR-047**: Approval decisions MUST identify revision, actor, time, outcome, and reason.
- **FR-048**: An actor who authored or promoted a revision MUST NOT approve it.
- **FR-049**: Multiple roles MUST NOT bypass actor-level separation.
- **FR-050**: New revisions MUST NOT inherit approval or export readiness.
- **FR-051**: Export MUST use only the approved revision and pinned deliverable definitions.
- **FR-052**: Export MUST NOT begin before gates and approval are valid.
- **FR-053**: Export failure MUST NOT produce fabricated or placeholder deliverables.
- **FR-054**: Export attempts and assets MUST retain status, integrity, revision, and failure.
- **FR-055**: Export retry MUST create a new attempt.
- **FR-056**: The manifest MUST identify the complete lineage and asset integrity identifiers.
- **FR-057**: Superseded packages MUST remain historical and not appear current.

#### Authorization, Audit, and Interface Integrity

- **FR-058**: The system MUST enforce Author, Reviewer, Approver, and Admin responsibilities.
- **FR-059**: Unauthorized attempts MUST produce no state mutation and MUST be audited.
- **FR-060**: Admin privilege alone MUST NOT bypass workflow governance.
- **FR-061**: Every mutation, automated decision, and failed protected action MUST create
  append-only audit evidence.
- **FR-062**: Audit evidence MUST identify the actor or process, initiating actor, time,
  action, record, correlation identity, outcome, and reason.
- **FR-063**: Historical business evidence MUST NOT be hard-deleted.
- **FR-064**: Long-running operations MUST expose persisted status.
- **FR-065**: Refreshing or resuming MUST restore state without duplicating commands.
- **FR-066**: Errors MUST identify the failed action and a valid recovery path when possible.
- **FR-067**: The interface MUST NOT display success for failed or incomplete work.
- **FR-068**: Core workflows MUST be keyboard-operable, visibly focused, semantically
  labeled, and understandable without color alone.

### Key Entities

- **Stream**: A named offer workflow with immutable versions.
- **Stream Version**: Published inputs, deliverables, policies, gates, and configuration.
- **Deliverable Definition**: A required output and its validity conditions.
- **Offer**: An engagement pinned to one stream version.
- **Source Resource / Source Version**: Logical source and immutable checked content.
- **Source Chunk**: Immutable source-version text/location/hash plus one model-versioned embedding.
- **Retrieval Snapshot**: Immutable eligible-source list, supported search/model configuration, and
  ranked chunk evidence pinned to one offer, policy, and generation attempt.
- **Generation Attempt**: One live or replay execution with immutable provenance and outcome.
- **Artifact Revision**: Immutable web-offer version linked to its parent and attempt.
- **Content Unit**: Reviewable section, claim, requirement, risk, or pricing row.
- **Citation**: Structured link to an exact source version and location.
- **Feedback**: Structured improvement request linked to a revision and content unit.
- **Gate Definition / Gate Evaluation**: Versioned rule and immutable revision result.
- **Approval Decision**: Immutable approval or rejection by an eligible actor.
- **Export Attempt / Export Asset**: One render execution and its checked outputs.
- **Traceability Manifest**: Machine-readable reconstruction of complete offer lineage.
- **Audit Event**: Append-only evidence for an action, decision, or failure.
- **Role Assignment**: Effective governed authority for a user and scope.

### Requirement Traceability

| Requirement group | Acceptance scenarios | Required lineage evidence |
|-------------------|----------------------|---------------------------|
| FR-001 to FR-009 | US1-AS1, US3-AS11, US6-AS1 to US6-AS5 | Stream and offer versions |
| FR-010 to FR-021 | US1-AS2 to US1-AS9, US5-AS1 to US5-AS5 | Sources and attempts |
| FR-022 to FR-030 | US1-AS4 to US1-AS7, US4-AS1 to US4-AS6 | Content and citations |
| FR-031 to FR-041 | US2-AS1 to US2-AS9 | Feedback and revisions |
| FR-042 to FR-057 | US3-AS1 to US3-AS11 | Gates, approval, and export |
| FR-058 to FR-068 | US3-AS5, US4-AS5 to US4-AS6, US6-AS6 to US6-AS7 | Roles and audit |

### Automated Evidence

The requested 100% end-to-end coverage means complete behavioral evidence, not
source-code line coverage.

An acceptance obligation is every independently observable outcome derived from:

- Every Then clause in every acceptance scenario.
- Every role and separation-of-duties branch.
- Every required lifecycle transition.
- Every success, validation, failure, retry, stale-state, and authorization branch.
- Every stream-specific deliverable condition.

The release threshold is exactly 100% of in-scope acceptance obligations. An obligation
counts only when an automated browser test maps to it, performs the action, asserts the
visible outcome, verifies durable state when applicable, proves prohibited mutations did
not occur for negative cases, and runs without skip or quarantine.

Request-level automation may prepare deterministic state, inject failures, and verify
nonvisual evidence, but it does not replace browser interaction for user-facing behavior.
Manual testing, screenshots without assertions, route-load smoke tests, and source-code
coverage percentages do not count toward this measure.

The evidence matrix MUST contain:

| Requirement | Acceptance obligation | Role | Preconditions | Test ID | Assertions | Result |
|-------------|-----------------------|------|---------------|---------|------------|--------|

A release run MUST have:

- No uncovered requirement or obligation.
- No skipped, pending, quarantined, or focused test.
- No unexpected browser console error or unhandled request failure.
- No dependency on live AI availability for deterministic verification.
- Explicit fault injection proving live failures never become replay output.

## Success Criteria

### Measurable Outcomes

- **SC-001**: An Author can create the first-stream offer and reach a reviewable replay
  draft within 10 minutes.
- **SC-002**: At least 95% of representative users complete the primary guided journey
  on their first attempt.
- **SC-003**: Valid feedback produces a candidate ready for comparison within 90 seconds
  in replay mode.
- **SC-004**: One hundred identical replay executions produce identical normalized offer
  and trace integrity identifiers.
- **SC-005**: One hundred injected live-provider failures produce zero replay output or
  false success.
- **SC-006**: Every sampled sourced content unit navigates to available evidence.
- **SC-007**: Every unsupported content unit is visibly identified and governed.
- **SC-008**: Unauthorized and separation-of-duties tests produce zero state mutation.
- **SC-009**: Every failed blocking-gate test prevents approval and export.
- **SC-010**: Every validated export has web offer, approval, DOCX, XLSX, and manifest
  referencing the same revision.
- **SC-011**: Every deliverable integrity identifier validates against its content.
- **SC-012**: A completed offer can be reconstructed without mutable free-text explanations.
- **SC-013**: The evidence matrix reports 100% with no skipped or quarantined tests.
- **SC-014**: The canonical interface has zero unresolved critical or major defects in
  the release scope.
- **SC-015**: Release journeys produce no unexpected browser errors or request failures.

For SC-014 release triage, a **critical** defect permits data loss, authorization bypass, fabricated
success, trace-integrity failure, or complete loss of the primary journey. A **major** defect prevents
an in-scope journey, route, public contract, or required deliverable without a viable workaround.
The final verification record is the release defect inventory and sign-off source.

## Assumptions

- One canonical product interface is maintained.
- The first production-quality slice is light_maintenance_response.
- A curated, legally usable sample corpus exists for deterministic acceptance testing.
- Published definitions and lineage records are immutable.
- A relational revision ledger is authoritative.
- Binary content can be retained through integrity-preserving object storage.
- Replay packages are versioned and retained for historical reproduction.
- Live credentials and availability are deployment concerns; failures remain visible.
- Advisory gates may be acknowledged; blocking gates have no first-release override.
- Accepted feedback does not automatically retrain or alter shared generation configuration.
- Authentication is supplied by the platform; this feature defines authorization behavior.

## Out of Scope

- Maintaining a second product interface.
- Automatic global model training from individual feedback.
- Silent execution-mode fallback.
- Full event sourcing.
- A graph database as authoritative state.
- Editing published stream versions in place.
- Hard deletion of historical evidence.
- Blocking-gate waivers or administrative bypasses.
- Simultaneous collaborative editing of one revision.
- Automatic migration of offers to newer stream versions.
- Additional export formats such as PDF.
- External customer delivery, electronic signature, billing, or procurement integration.
- Cross-offer analytics and automated prompt, skill, or template optimization.
