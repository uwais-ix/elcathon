# Tasks: AI Stream Studio And Offer Dashboard

**Input**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, and `contracts/`
**Tests**: Test-first behavior and complete mapped Playwright evidence are mandatory.

## Phase 1: Specification And Contract

- [x] T001 Create the approved feature intent in `specs/004-ai-stream-studio/spec.md`
- [x] T002 [P] Record architecture decisions in `specs/004-ai-stream-studio/research.md`
- [x] T003 [P] Define entities and invariants in `specs/004-ai-stream-studio/data-model.md`
- [x] T004 Define operation intent in `specs/004-ai-stream-studio/contracts/stream-studio-api.yaml`
- [x] T005 Extend the canonical OpenAPI in `specs/003-offer-generation/contracts/public-api.yaml` and regenerate `packages/api-client/src/schema.ts`

## Phase 2: Stream Studio Foundation

- [x] T006 Add V6 ledger tables/columns/guards in `apps/api-spring/src/main/resources/db/migration/V6__stream_configuration_studio.sql` and H2 parity
- [x] T007 Add failing Spring tests for duplication, optimistic revisions, immutable templates, proposals, decisions, and runtime sanitization
- [x] T008 Implement `AiRuntimeCatalog` from safe Spring profile configuration
- [x] T009 Implement `OfficeTemplateAnalyzer` with DOCX/XLSX regions and formula preservation
- [x] T010 Implement focused `StreamStudioService` persistence, validation, duplication, upload, proposal, and decision boundaries
- [x] T011 Implement `StreamAdministrationController` and operation-level authorization/idempotency/audit
- [x] T012 Update runtime OpenAPI parity and generated-client drift tests

## Phase 3: Guided Stream Creation And Duplication

- [x] T013 [US1] Add failing Playwright coverage for blank/duplicate/stale-save journeys
- [x] T014 [US1] Redesign `admin-streams.page.ts` around search, grouped versions, Start blank, Duplicate, and successor starts; template upload and AI-assisted configuration remain inside the Studio
- [x] T015 [US1] Replace JSON editing in `admin-stream-version.page.ts` with URL-backed typed studio steps
- [x] T016 [US1] Add typed builders for files, canonical fields, content sections, checks, and deliverables
- [x] T017 [US1] Add visible dirty/saving/saved/conflict/validation states and safe navigation

## Phase 4: Templates, Calculations, And Links

- [x] T018 [US2] Add curated Windows-safe DOCX/XLSX studio fixtures
- [x] T019 [US2] Add failing Spring and Playwright tests for upload, analysis, unsafe files, mapping, and blockers
- [x] T020 [US2] Build template upload, status, structure preview, and warning UI
- [x] T021 [US2] Build canonical field mapping rows connecting multiple template regions
- [x] T022 [US2] Build allowlisted calculation editor with typed inputs, sample evaluation, rounding, and cycle errors
- [x] T023 [US2] Build schema-driven stream web preview

## Phase 5: AI Configuration And Runtime

- [x] T024 [US3] Add failing tests for default/override runtime, persisted attempts, invalid output, no fallback, selective apply, and stale conflict
- [x] T025 [US3] Implement deterministic REPLAY proposals and strict LIVE structured proposal parsing
- [x] T026 [US3] Persist concrete sanitized runtime snapshots and proposal provenance
- [x] T027 [US3] Build plain-language AI brief, template selection, safe runtime controls, and attempt status UI
- [x] T028 [US3] Build grouped proposal review with selective apply/dismiss and before/after explanation

## Phase 6: Offer Dashboard And Web Views

- [x] T029 [US4] Add failing tests for dashboard summaries, role/state next actions, and navigation
- [x] T030 [US4] Implement `getOfferDashboard` read model
- [x] T031 [US4] Add `/offers/:offerId/overview` and make offer-list Open Offer links stable
- [x] T032 [US4] Add shared role-aware offer navigation to focused views
- [x] T033 [US4] Add safe structured web content renderer and replace raw object JSON in workspace/revision/compare views

## Phase 7: Validation And Publication

- [x] T034 [US5] Add failing tests for grouped blockers and pinned runtime/template/configuration hashes
- [x] T035 [US5] Implement typed schema-two validation and publication compilation
- [x] T036 [US5] Make generation consume configured web sections and pinned runtime evidence with schema-one compatibility
- [x] T037 [US5] Resolve stream template evidence into export payloads without a hardcoded fallback
- [x] T038 [US5] Add readable Review step with links back to every blocking field

## Phase 8: Contextual Help Last

- [x] T039 [US6] Add `helpTopic` route metadata and a registry entry for every active route/studio step
- [x] T040 [US6] Implement global keyboard/mobile help dialog with focus restoration and state preservation
- [x] T041 [US6] Add static completeness and Playwright coverage for every route/step/role help context

## Phase 9: Evidence And Release

- [x] T042 Expand `requirements-traceability.md`, `test-matrix.md`, and executable evidence IDs for every new obligation
- [x] T043 Update architecture, ADR, wiki, README, and workspace decision log
- [x] T044 Run focused Spring/Angular/contract/Playwright tests and fix all failures
- [x] T045 Run the complete `npm run verify` release gate with no skip/focus/quarantine
- [x] T046 Run desktop/mobile visual QA for registry, every studio step, proposal review, dashboard, web views, and help; record the inspected surfaces and findings in `specs/004-ai-stream-studio/verification.md`
- [x] T047 Refresh GitNexus and record impact plus residual risks in `specs/004-ai-stream-studio/verification.md`
- [x] T048 Commit and push the verified `004-stream-studio` branch

## Dependencies

- T005-T012 block UI integration.
- US1 provides the draft shell used by US2 and US3.
- US4 can proceed after the dashboard contract exists.
- US5 requires US1-US3 configuration evidence.
- Help is intentionally implemented only after all active routes and steps stabilize.
- Release evidence runs after all stories and documentation are synchronized.
