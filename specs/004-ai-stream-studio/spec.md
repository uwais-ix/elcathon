# Feature Specification: AI Stream Studio And Offer Dashboard

**Feature Branch**: `004-stream-studio`
**Created**: 2026-07-11
**Status**: Implemented and verified
**Input**: Replace raw stream JSON with a guided configuration studio that can duplicate streams,
ingest templates, propose configurations with AI, expose safe runtime choices, render the canonical
web representation, provide a better offer dashboard, and add contextual help to every screen last.

## Product Intent

Stream configuration is infrequent but consequential work. Administrators should work in domain
language rather than JSON, opaque UUIDs, or executable scripts. The studio compiles a typed draft
into the existing immutable `StreamVersion` definition. AI and template analysis may propose work,
but only an Admin can apply a proposal or publish a definition.

Canonical fields connect source templates, calculations, web content, gates, and output templates:

```text
DOCX/XLSX regions -> canonical fields -> calculations -> web views
                                            |            -> DOCX/XLSX bindings
                                            `------------> checks and citations
```

The fixed governed offer lifecycle remains authoritative. This feature configures work inside that
lifecycle; it does not create a general workflow engine or allow a stream to bypass review, gates,
approval, export integrity, or audit.

## User Scenarios & Testing

### User Story 1 - Create Or Duplicate A Guided Stream (Priority: P1)

As an Admin, I want to start from a similar published stream or a blank guided draft so that I can
configure a new offer type without editing JSON or copying technical identifiers.

**Independent Test**: Duplicate a published stream, edit its friendly fields and file requirements,
and prove the source is unchanged while the new draft retains derivation lineage.

**Acceptance Scenarios**:

1. **US1-AS1**: **Given** a published stream, **when** an Admin duplicates it with a new key and name,
   **then** an independent version-one draft is created with copied typed configuration, immutable
   template references, and `copiedFromVersionId` lineage.
2. **US1-AS2**: **Given** the stream registry, **when** an Admin starts blank, **then** the studio opens
   at Overview with friendly defaults and no JSON or required UUID field.
3. **US1-AS3**: **Given** two editors, **when** a stale editor saves, **then** the server returns a typed
   conflict and does not overwrite the newer draft.
4. **US1-AS4**: **Given** a draft, **when** the Admin configures files, content, calculations, checks,
   and deliverables through typed controls, **then** the compiled preview changes without exposing
   the underlying payload as an editable text blob.

### User Story 2 - Import, Analyze, And Link Templates (Priority: P1)

As an Admin, I want to upload existing DOCX and XLSX templates and map their regions through shared
canonical fields so that the same data can drive the web offer and final deliverables.

**Independent Test**: Upload one DOCX and one XLSX fixture, inspect extracted headings/sheets/formulas,
link targets through canonical fields, and see unresolved targets block publication.

**Acceptance Scenarios**:

1. **US2-AS1**: **Given** a draft, **when** an Admin uploads a supported template, **then** immutable
   bytes, SHA-256, media type, purpose, analyzer version, regions, and warnings are retained.
2. **US2-AS2**: **Given** a DOCX, **when** analysis completes, **then** headings, paragraphs, tables,
   placeholders, and precise locators appear in a readable preview.
3. **US2-AS3**: **Given** an XLSX, **when** analysis completes, **then** sheets, cells, formula text,
   and supported calculation suggestions appear without evaluating untrusted macros or external links.
4. **US2-AS4**: **Given** template regions from multiple files, **when** an Admin maps them to one
   canonical field, **then** all links are visible and type mismatches are actionable.
5. **US2-AS5**: **Given** an unsupported, malformed, or oversized file, **when** upload is attempted,
   **then** the failure is typed, no ready template is fabricated, and the draft remains unchanged.

### User Story 3 - Generate And Review Configuration With AI (Priority: P1)

As an Admin, I want AI to propose a stream configuration from a plain-language brief and selected
templates so that I can accelerate setup while retaining explicit control and traceability.

**Independent Test**: Generate a replay proposal, review grouped changes, selectively apply it, and
prove a failed or stale proposal never mutates the draft.

**Acceptance Scenarios**:

1. **US3-AS1**: **Given** a draft, **when** the Admin opens AI & Runtime, **then** the sanitized Spring
   profile default is selected and no endpoint, token, credential alias, or secret is exposed.
2. **US3-AS2**: **Given** a brief and selected templates, **when** an explicit LIVE or REPLAY design
   attempt starts, **then** the attempt is persisted with runtime, model, input hashes, actor, and status
   before external work.
3. **US3-AS3**: **Given** a successful attempt, **then** a proposal grouped by Files, Content,
   Calculations, Links, Checks, Deliverables, and Runtime is shown for review but the draft is unchanged.
4. **US3-AS4**: **Given** a proposal, **when** an Admin applies selected groups against the expected
   draft revision, **then** one immutable decision records before/after hashes and the updated revision.
5. **US3-AS5**: **Given** an invalid provider response, timeout, or unsupported configuration, **then**
   the attempt fails visibly, produces no applied decision, and never falls back to the other mode.
6. **US3-AS6**: **Given** the draft changed after proposal creation, **when** apply is attempted, **then**
   the proposal is marked stale and no newer work is overwritten.

### User Story 4 - Preview Web Content And Operate From A Dashboard (Priority: P2)

As an offer participant, I want a stable overview and readable web representations so that I can
understand progress and work without navigating raw objects or guessing the next screen.

**Independent Test**: Open an offer dashboard, follow role-appropriate next actions, switch between
Overview, Offer, Sources, Review, Checks, Exports, and Trace, and inspect typed web content.

**Acceptance Scenarios**:

1. **US4-AS1**: **Given** any offer state, **when** an authorized user opens `/offers/{id}/overview`,
   **then** current stage, source readiness, active revision, feedback, checks, approval, package,
   recent activity, and a legal next action are visible.
2. **US4-AS2**: **Given** a configured web schema, **when** a stream preview or revision is opened,
   **then** text, metrics, key/value groups, tables, pricing rows, and evidence render through safe typed
   components instead of raw JSON or arbitrary HTML.
3. **US4-AS3**: **Given** an offer route, **when** users switch views, **then** a shared offer navigation
   preserves the offer identity and hides commands their role cannot perform.
4. **US4-AS4**: **Given** the offer list, **when** a user opens an offer, **then** it always enters the
   dashboard rather than guessing a resume route in the browser.

### User Story 5 - Validate And Publish A Reproducible Stream (Priority: P2)

As an Admin, I want a plain-language review that validates every link and pins runtime/template
evidence so that published streams remain reproducible after defaults change.

**Independent Test**: Resolve validation issues, publish, change the active profile default in test
setup, and prove the published definition still references its original runtime snapshot and assets.

**Acceptance Scenarios**:

1. **US5-AS1**: **Given** a draft with missing mappings, duplicate keys, unsupported calculations, or
   invalid runtime selection, **when** Review opens, **then** all blocking issues are grouped by step.
2. **US5-AS2**: **Given** a valid draft using the application default, **when** it publishes, **then**
   Spring resolves and stores concrete provider/model/parameters/version/hash rather than `DEFAULT`.
3. **US5-AS3**: **Given** a published stream, **when** system defaults or source templates later change,
   **then** the definition hash, pinned runtime, template hashes, web schema, and existing offers remain
   unchanged.
4. **US5-AS4**: **Given** any configuration mutation, proposal, decision, validation, duplication, or
   publication, **then** correlated immutable audit evidence identifies actor and before/after state.

### User Story 6 - Get Contextual Help Everywhere (Priority: P3)

As any user, I want concise help for the screen and task I am viewing so that I can recover without
technical knowledge or leaving my work.

**Independent Test**: Iterate every active route and every studio step, open help with keyboard and
mobile viewports, close it, and prove page state and focus are preserved.

**Acceptance Scenarios**:

1. **US6-AS1**: **Given** any active route, **when** the user invokes the global help command, **then**
   a route-, role-, and studio-step-aware dialog explains purpose, actions, blockers, terms, and recovery.
2. **US6-AS2**: **Given** help is open, **when** Escape or Close is used, **then** focus returns to the
   invoking control and unsaved page state is preserved.
3. **US6-AS3**: **Given** a newly added active route or studio step without help, **then** a static test
   fails before release.

### Edge Cases

- Duplicate keys are normalized and rejected without creating a partial draft.
- A source version can be duplicated repeatedly without sharing mutable configuration.
- Template bytes are content-addressed; re-uploading identical bytes does not weaken lineage.
- Password-protected, macro-enabled, external-link, ZIP-bomb, malformed, and oversized templates fail.
- Unsupported spreadsheet formulas remain visible as warnings and cannot become executable expressions.
- AI output is treated as untrusted structured input and must pass schema and domain validation.
- Browser refresh while an attempt is running reconstructs persisted status.
- Runtime options can disappear for new drafts without invalidating an already published snapshot.
- Help content never claims a command is legal when server authorization rejects it.

## Requirements

### Functional Requirements

- **FR-001**: Admins MUST create blank stream drafts through friendly fields without JSON or manual UUIDs.
- **FR-002**: Admins MUST duplicate a published stream into an independent version-one draft with lineage.
- **FR-003**: Draft mutations MUST require an expected revision and reject stale writes without mutation.
- **FR-004**: The studio MUST expose seven URL-backed steps: overview; files; templates and content;
  calculations and links; checks; AI/runtime; and review.
- **FR-005**: Draft configuration MUST use typed canonical fields, web sections, calculations, mappings,
  checks, deliverables, and runtime selection.
- **FR-006**: The system MUST accept DOCX and XLSX template uploads through Spring only.
- **FR-007**: Every template version MUST retain content hash, object key, purpose, media type, actor,
  analyzer version, extracted regions, warnings, and time.
- **FR-008**: Analysis MUST preserve DOCX structure and XLSX sheet/cell/formula identity without macros,
  scripts, external calls, or arbitrary formula execution.
- **FR-009**: Canonical-field mappings MUST make cross-template relationships and type conflicts visible.
- **FR-010**: Only an allowlisted declarative calculation language MAY execute.
- **FR-011**: AI design MUST require explicit LIVE or REPLAY selection and MUST never silently fall back.
- **FR-012**: A design attempt MUST be persisted before provider or replay execution.
- **FR-013**: AI success MUST create an immutable proposal, never silently mutate or publish a stream.
- **FR-014**: Proposal application MUST be selective, optimistic-concurrency checked, audited, and reversible
  only through another explicit draft change.
- **FR-015**: Failed, rejected, or stale proposals MUST preserve the current draft.
- **FR-016**: Spring MUST expose a sanitized runtime catalog derived from profile configuration.
- **FR-017**: Frontend runtime input MUST be limited to advertised presets/models and bounded non-secret
  parameters; URLs, tokens, and credentials MUST remain server-only.
- **FR-018**: Drafts defaulting to the Spring profile MUST resolve to an immutable concrete runtime snapshot
  on publication.
- **FR-019**: Published definitions MUST pin template hashes, runtime snapshot, typed web schema,
  calculations, checks, and generation policy in the definition hash.
- **FR-020**: Stream preview and offer revisions MUST render supported content through safe typed web
  components rather than editable JSON or arbitrary HTML.
- **FR-021**: Every offer MUST have a stable dashboard showing lifecycle progress and server-derived next action.
- **FR-022**: Offer routes MUST share role-aware view navigation and preserve offer context.
- **FR-023**: The offer list MUST open the dashboard instead of guessing a route from state.
- **FR-024**: Existing published schema-one streams and offers MUST remain readable and executable.
- **FR-025**: Admin validation MUST group all blocking issues by studio step and publication MUST reject any.
- **FR-026**: Every duplicate, upload, analysis, proposal, decision, save, validation, and publication MUST
  retain correlated actor and integrity evidence.
- **FR-027**: Every active screen and studio step MUST have route-aware contextual help.
- **FR-028**: Help MUST be keyboard operable, mobile usable, focus restoring, and state preserving.
- **FR-029**: The frontend MUST use the generated API client and contain no parallel handwritten transport model.
- **FR-030**: All new requirements, scenarios, routes, operations, roles, failures, and transitions MUST map
  to passing Playwright evidence with no skip, focus, or quarantine.

### Roles And State Transitions

| Current state | Action | Role | Next state | Failure behavior | Evidence |
|---------------|--------|------|------------|------------------|----------|
| none | create blank or duplicate | Admin | DRAFT | typed validation/conflict; no partial stream | command receipt + audit |
| DRAFT | upload/analyze template | Admin | DRAFT | immutable rejected-analysis audit; draft unchanged | upload/analysis hash |
| DRAFT | start design attempt | Admin | PENDING/RUNNING | typed failed attempt; no fallback | mode/runtime/input hashes |
| RUNNING | complete design | system for Admin | READY_FOR_REVIEW/FAILED | terminal persisted outcome | proposal/failure hash |
| READY_FOR_REVIEW | apply or dismiss | Admin | APPLIED/DISMISSED or derived STALE | stale conflict; draft unchanged | decision or rejected audit + before/after hash |
| DRAFT | validate | Admin | DRAFT | all issues returned | validation snapshot |
| DRAFT | publish | Admin | PUBLISHED | blocking issues; no status change | definition/runtime/template hashes |

### Key Entities

- **StreamVersion Draft**: Mutable typed configuration with monotonic draft revision and derivation lineage.
- **TemplateVersion**: Immutable Office template bytes, metadata, purpose, content hash, and extracted structure.
- **TemplateRegion**: Stable typed locator for a DOCX or XLSX structure.
- **CanonicalField**: Stable typed data key shared by inputs, calculations, web views, and template bindings.
- **CalculationDefinition**: Allowlisted typed expression with dependencies, rounding, and output field.
- **WebViewDefinition**: Safe component type and ordered field/content bindings.
- **AiRuntimeSnapshot**: Concrete non-secret provider, model, bounded parameters, adapter version, and hash.
- **StreamConfigurationProposal**: Immutable traced AI/replay suggestion against an exact draft revision.
- **StreamConfigurationDecision**: Explicit selective apply or dismissal with before/after hashes.
- **OfferDashboard**: Read model for progress, next action, evidence counts, and focused-view navigation.
- **HelpTopic**: Route/role/step-keyed task guidance rendered by the global help dialog.

## Success Criteria

- **SC-001**: An Admin duplicates a stream and reaches a valid editable draft in under 60 seconds.
- **SC-002**: A complete stream can be configured and published without typing JSON or a UUID.
- **SC-003**: DOCX/XLSX fixtures expose 100% of expected headings, sheets, placeholders, formula text, and locators.
- **SC-004**: Failed or stale AI proposals produce zero unintended draft mutations across 100 injected failures.
- **SC-005**: Published runtime/template/configuration hashes remain identical after system-default changes.
- **SC-006**: Every configured content type has a readable desktop and mobile web representation.
- **SC-007**: Every offer state presents one truthful dashboard and only legal next actions.
- **SC-008**: Every active route and studio step has accessible contextual help.
- **SC-009**: The expanded acceptance matrix reports exactly 100% executed evidence with no skip or quarantine.
- **SC-010**: Release journeys produce zero unexpected browser, accessibility, or request errors.

## Assumptions And Non-Goals

- DOCX and XLSX are the editable template formats in this slice; PDF remains a source/reference format.
- AI proposals can use LIVE or deterministic REPLAY; CI requires no external provider.
- Existing authentication, Admin role, object storage, ledger, and audit mechanisms are reused.
- This feature does not provide arbitrary code, JavaScript, Python, SpEL, macros, BPMN, a general node editor,
  browser-managed secrets, AI auto-publication, global training, or pixel-perfect Office editing.
- Review, gates, approval, export, and traceability remain fixed governed stages.
