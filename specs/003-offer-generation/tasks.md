# Tasks: Traceable Offer Generation

**Input**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `quickstart.md`, both
contracts, `requirements-traceability.md`, and `test-matrix.md`

**Tests**: Test-first work is mandatory. A behavior task is incomplete until its mapped backend,
renderer, component, and Playwright evidence passes.

## Format

`[ID] [P?] [Story?] Description with exact file path`

- `[P]` means the task can run concurrently because its write scope is disjoint.
- `[USn]` maps implementation to the user story in `spec.md`.
- Task IDs are execution order, not evidence IDs.

## Phase 1: Contract And Workspace Setup

- [ ] T001 Copy the reviewed public contract to `apps/api-spring/src/main/resources/openapi/public-api.yaml` and the renderer contract to `apps/docgen-fastapi/openapi/docgen-api.yaml`
- [ ] T002 [P] Add root npm workspaces and scripts for `apps/frontend-vibe`, `packages/api-client`, and `tests/e2e` in `package.json` and `pnpm-workspace.yaml`
- [ ] T003 [P] Configure reproducible OpenAPI TypeScript generation in `packages/api-client/package.json`, `packages/api-client/openapi-ts.config.mjs`, and `packages/api-client/src/`
- [ ] T004 [P] Add curated Windows-safe requirement and pricing sources plus replay metadata in `packages/shared-fixtures/light-maintenance-response-v1/` and `tests/e2e/fixtures/sources/`
- [ ] T005 Define the canonical route, operation, transition, and role manifests in `tests/e2e/manifests/` from `test-matrix.md`
- [ ] T006 [P] Add contract semantic validation and generated-client drift scripts in `scripts/validate-openapi.mjs` and `scripts/check-api-client.mjs`
- [ ] T007 [P] Add Spring OpenAPI Generator and contract-test configuration in `apps/api-spring/pom.xml`
- [ ] T008 [P] Add deterministic renderer contract and coverage dependencies in `apps/docgen-fastapi/pyproject.toml`
- [ ] T009 Record the legacy controllers, routes, apps, Compose services, and CI jobs to retire in `specs/003-offer-generation/retirement-inventory.md`
- [ ] T010 Run the contract validators and generated-client compile check, recording the commands in `specs/003-offer-generation/quickstart.md`

## Phase 2: Shared Foundations

**Checkpoint**: No user-story work starts until these shared contracts, security, storage, and
evidence fixtures are executable.

- [ ] T011 [P] Write failing PostgreSQL migration and immutability tests in `apps/api-spring/src/test/java/com/elcathon/offerengine/contract/LedgerMigrationIT.java`
- [ ] T012 [P] Write failing authorization, idempotency, typed-problem, and audit tests in `apps/api-spring/src/test/java/com/elcathon/offerengine/identityaudit/`
- [ ] T013 [P] Write failing S3 upload/download/checksum tests in `apps/api-spring/src/test/java/com/elcathon/offerengine/shared/storage/`
- [ ] T014 Add the canonical relational ledger and first-stream seed migration in `apps/api-spring/src/main/resources/db/migration/V4__traceable_offer_ledger.sql`
- [ ] T015 Implement injected clock, canonical JSON, SHA-256, correlation, idempotency receipts, and typed problems in `apps/api-spring/src/main/java/com/elcathon/offerengine/shared/`
- [ ] T016 Implement JWT principal mapping, E2E-only deterministic principals, role assignment lookup, and method authorization in `apps/api-spring/src/main/java/com/elcathon/offerengine/identityaudit/security/`
- [ ] T017 Implement same-transaction append-only audit evidence and denied-command audit recording in `apps/api-spring/src/main/java/com/elcathon/offerengine/identityaudit/`
- [ ] T018 Implement the provider-neutral binary object port and S3 adapter in `apps/api-spring/src/main/java/com/elcathon/offerengine/shared/storage/`
- [ ] T019 Implement explicit `LiveGenerationPort` and `ReplayGenerationPort` boundaries with no mutual fallback in `apps/api-spring/src/main/java/com/elcathon/offerengine/execution/generation/`
- [ ] T020 Configure PostgreSQL and MinIO Testcontainers, fixed clocks, seeded actors, worker barriers, and fault switches in `apps/api-spring/src/test/java/com/elcathon/offerengine/support/`
- [ ] T021 [P] Configure Angular generated-client injection, actor session, route guards, typed problem handling, and request correlation in `apps/frontend-vibe/src/app/core/`
- [ ] T022 [P] Replace the current shell with accessible canonical navigation and operation status in `apps/frontend-vibe/src/app/shell/` and `apps/frontend-vibe/src/app/app.routes.ts`
- [ ] T023 [P] Configure Playwright as separate `setup`, `chromium`, and `api` projects with one canonical frontend in `tests/e2e/playwright.config.ts`
- [ ] T024 [P] Implement isolated actors, API setup, fixed clock, fault injection, console/page/request guards, and cleanup fixtures in `tests/e2e/fixtures/`
- [ ] T025 Implement the zero-gap coverage validator for all 321 evidence IDs and forbidden annotations in `tests/e2e/scripts/verify-evidence.mjs`
- [ ] T026 Run foundation contract, security, storage, client, and evidence-validator tests and record the baseline in `specs/003-offer-generation/verification.md`

## Phase 3: User Story 1 - Source-Grounded Offer

**Goal**: An Author creates a pinned offer, uploads real checked sources, runs explicit replay, and
reviews immutable cited content.

**Independent Test**: `US1-AS1` through `US1-AS9` pass without live AI availability.

- [ ] T027 [P] [US1] Write failing stream, offer, source-version, replacement, and readiness integration tests in `apps/api-spring/src/test/java/com/elcathon/offerengine/definition/` and `apps/api-spring/src/test/java/com/elcathon/offerengine/source/`
- [ ] T028 [P] [US1] Write failing replay attempt, revision, manual revision, content-unit, and citation tests in `apps/api-spring/src/test/java/com/elcathon/offerengine/execution/`
- [ ] T029 [P] [US1] Write `PW-US1-AS1` through `PW-US1-AS9` and mapped `PW-FR-*` evidence in `tests/e2e/specs/author-offer-generation.spec.ts`
- [ ] T030 [US1] Implement immutable stream-version queries and the validated `light_maintenance_response` seed in `apps/api-spring/src/main/java/com/elcathon/offerengine/definition/`
- [ ] T031 [US1] Implement offer creation, stream-version pinning, legal state projection, and list/detail operations in `apps/api-spring/src/main/java/com/elcathon/offerengine/execution/offer/`
- [ ] T032 [US1] Implement multipart source upload, S3 write, SHA-256 verification, immutable replacement, and retrieval in `apps/api-spring/src/main/java/com/elcathon/offerengine/source/`
- [ ] T033 [US1] Implement deterministic extraction, typed locators, chunk persistence, readiness, and visible failure in `apps/api-spring/src/main/java/com/elcathon/offerengine/source/processing/`
- [ ] T034 [US1] Implement persisted replay attempts, pinned inputs, deterministic output validation, and failure-without-revision in `apps/api-spring/src/main/java/com/elcathon/offerengine/execution/generation/`
- [ ] T035 [US1] Implement immutable revisions, manual child revisions, content units, structured citations, support status, and history in `apps/api-spring/src/main/java/com/elcathon/offerengine/execution/revision/`
- [ ] T036 [P] [US1] Implement stream and offer-list routes in `apps/frontend-vibe/src/app/features/streams/` and `apps/frontend-vibe/src/app/features/offers/list/`
- [ ] T037 [P] [US1] Implement offer creation and source intake routes with real multipart upload in `apps/frontend-vibe/src/app/features/offers/create/` and `apps/frontend-vibe/src/app/features/sources/`
- [ ] T038 [US1] Implement explicit generation, persisted operation status, revision workspace, citation evidence, support markers, and manual correction in `apps/frontend-vibe/src/app/features/revisions/`
- [ ] T039 [US1] Pass US1 backend, component, refresh/idempotency, accessibility, and Playwright evidence in `tests/e2e/specs/author-offer-generation.spec.ts` with no unexpected browser or request errors

## Phase 4: User Story 2 - Governed AI Feedback

**Goal**: Reviewer feedback produces a candidate linked to an exact base; comparison and promotion
or rejection never overwrite history.

**Independent Test**: `US2-AS1` through `US2-AS9` pass, including failure, staleness, and isolation.

- [ ] T040 [P] [US2] Write failing feedback, candidate, comparison, promotion, rejection, concurrency, and isolation tests in `apps/api-spring/src/test/java/com/elcathon/offerengine/execution/feedback/`
- [ ] T041 [P] [US2] Write `PW-US2-AS1` through `PW-US2-AS9` and mapped `PW-FR-*` evidence in `tests/e2e/specs/reviewer-feedback-loop.spec.ts`
- [ ] T042 [US2] Implement immutable structured feedback and feedback-to-attempt linkage in `apps/api-spring/src/main/java/com/elcathon/offerengine/execution/feedback/`
- [ ] T043 [US2] Extend replay and live attempt commands to use a pinned base revision and selected feedback without modifying global configuration in `apps/api-spring/src/main/java/com/elcathon/offerengine/execution/generation/`
- [ ] T044 [US2] Implement immutable feedback candidates and base/source/attempt/feedback lineage in `apps/api-spring/src/main/java/com/elcathon/offerengine/execution/revision/`
- [ ] T045 [US2] Implement stable content, citation, unsupported, and gate-impact comparison in `apps/api-spring/src/main/java/com/elcathon/offerengine/execution/comparison/`
- [ ] T046 [US2] Implement reasoned Reviewer promotion/rejection, one-active-revision protection, and stale-candidate conflicts in `apps/api-spring/src/main/java/com/elcathon/offerengine/governance/revision/`
- [ ] T047 [P] [US2] Implement structured feedback and regeneration controls in `apps/frontend-vibe/src/app/features/revisions/feedback/`
- [ ] T048 [US2] Implement keyboard-operable comparison, delta evidence, stale state, promotion, and rejection in `apps/frontend-vibe/src/app/features/revisions/compare/`
- [ ] T049 [US2] Pass US2 backend, concurrency, component, and Playwright evidence in `tests/e2e/specs/reviewer-feedback-loop.spec.ts` while proving unrelated offers retain identical configuration/output hashes

## Phase 5: User Story 3 - Gates, Approval, And Export

**Goal**: A promoted revision passes immutable gates, an independent actor approves it, and one
deterministic package is produced without fallback.

**Independent Test**: `US3-AS1` through `US3-AS11` pass, including partial failure and retry.

- [ ] T050 [P] [US3] Write failing gate, acknowledgement, approval, role-separation, and transition tests in `apps/api-spring/src/test/java/com/elcathon/offerengine/governance/`
- [ ] T051 [P] [US3] Write failing Spring-renderer contract, asset persistence, manifest, partial failure, retry, and checksum tests in `apps/api-spring/src/test/java/com/elcathon/offerengine/export/`
- [ ] T052 [P] [US3] Write failing renderer contract and 100-repeat DOCX/XLSX determinism tests in `apps/docgen-fastapi/tests/contract/` and `apps/docgen-fastapi/tests/test_determinism.py`
- [ ] T053 [P] [US3] Write `PW-US3-AS1` through `PW-US3-AS11` and mapped `PW-FR-*` evidence in `tests/e2e/specs/approver-governance-export.spec.ts`
- [ ] T054 [US3] Implement immutable gate attempts/results, blocking/advisory rules, complete-input hashes, and legal transitions in `apps/api-spring/src/main/java/com/elcathon/offerengine/governance/gates/`
- [ ] T055 [US3] Implement reasoned advisory acknowledgements and revision-specific approval/rejection with author/promoter separation in `apps/api-spring/src/main/java/com/elcathon/offerengine/governance/approval/`
- [ ] T056 [US3] Implement the validated `/v1/render` contract, deterministic DOCX/XLSX layouts, frozen metadata, and normalized OOXML archives in `apps/docgen-fastapi/app/`
- [ ] T057 [US3] Replace fallback export with strict renderer client validation and typed dependency failure in `apps/api-spring/src/main/java/com/elcathon/offerengine/export/render/`
- [ ] T058 [US3] Implement immutable export attempts/assets, S3 storage, partial failure, retry, and same-revision completion in `apps/api-spring/src/main/java/com/elcathon/offerengine/export/`
- [ ] T059 [US3] Implement canonical traceability-manifest construction, hashing, storage, and download verification in `apps/api-spring/src/main/java/com/elcathon/offerengine/export/manifest/`
- [ ] T060 [P] [US3] Implement gate, acknowledgement, approval, rejection, and separation-denial UI in `apps/frontend-vibe/src/app/features/governance/`
- [ ] T061 [US3] Implement export history, partial failure, retry, checksums, and authorized downloads in `apps/frontend-vibe/src/app/features/exports/`, then pass all US3 evidence

## Phase 6: User Story 4 - End-To-End Traceability

**Goal**: Authorized users reconstruct why every value and decision exists from persisted evidence.

**Independent Test**: `US4-AS1` through `US4-AS6` pass without fabricated graph data.

- [ ] T062 [P] [US4] Write failing trace reconstruction, audit filter, immutability, correlation, and manifest consistency tests in `apps/api-spring/src/test/java/com/elcathon/offerengine/identityaudit/` and `apps/api-spring/src/test/java/com/elcathon/offerengine/traceability/`
- [ ] T063 [P] [US4] Write `PW-US4-AS1` through `PW-US4-AS6` and mapped `PW-FR-*` evidence in `tests/e2e/specs/traceability-audit.spec.ts`
- [ ] T064 [US4] Implement relational offer-trace queries and chronological lineage DTO assembly in `apps/api-spring/src/main/java/com/elcathon/offerengine/traceability/`
- [ ] T065 [US4] Implement authorized audit-event filters and tamper-evident event chaining in `apps/api-spring/src/main/java/com/elcathon/offerengine/identityaudit/`
- [ ] T066 [P] [US4] Implement navigable trace, citation, attempt, revision, decision, and manifest views in `apps/frontend-vibe/src/app/features/traceability/`
- [ ] T067 [US4] Implement Admin audit route in `apps/frontend-vibe/src/app/features/administration/audit/` and pass US4 immutable-history evidence

## Phase 7: User Story 5 - Explicit Live And Replay Modes

**Goal**: Live and replay execution are truthful, isolated, visible, and reproducible.

**Independent Test**: `US5-AS1` through `US5-AS6` pass with adapter call counters and 100 repeats.

- [ ] T068 [P] [US5] Write failing live success/failure, replay determinism/mismatch, mode-isolation, and provenance tests in `apps/api-spring/src/test/java/com/elcathon/offerengine/execution/generation/GenerationModeIT.java`
- [ ] T069 [P] [US5] Write `PW-US5-AS1` through `PW-US5-AS6` and mapped `PW-FR-*` evidence in `tests/e2e/specs/execution-modes.spec.ts`
- [ ] T070 [US5] Implement one configured Spring AI live adapter with pinned provider/model/parameters and complete usage/failure metadata in `apps/api-spring/src/main/java/com/elcathon/offerengine/execution/generation/live/`
- [ ] T071 [US5] Implement versioned replay-package integrity and identical normalized output/trace hashes in `apps/api-spring/src/main/java/com/elcathon/offerengine/execution/generation/replay/`
- [ ] T072 [US5] Remove all automatic fixture fallback properties and calls from `apps/api-spring/src/main/resources/application*.yml` and `apps/api-spring/src/main/java/com/elcathon/offerengine/skill/`
- [ ] T073 [US5] Show immutable mode/provider/model/package/status consistently across workspace, comparison, and trace in `apps/frontend-vibe/src/app/features/`, then pass all US5 evidence

## Phase 8: User Story 6 - Stream And Role Governance

**Goal**: Admins manage valid immutable stream versions and role assignments without bypass power.

**Independent Test**: `US6-AS1` through `US6-AS7` pass for Admin and wrong-role actors.

- [ ] T074 [P] [US6] Write failing stream draft/publication/successor/retirement and role-assignment tests in `apps/api-spring/src/test/java/com/elcathon/offerengine/definition/` and `apps/api-spring/src/test/java/com/elcathon/offerengine/identityaudit/`
- [ ] T075 [P] [US6] Write `PW-US6-AS1` through `PW-US6-AS7` and mapped `PW-FR-*` evidence in `tests/e2e/specs/admin-stream-roles.spec.ts`
- [ ] T076 [US6] Implement draft validation, update, publish freeze, linked successor, retirement, and existing-offer compatibility in `apps/api-spring/src/main/java/com/elcathon/offerengine/definition/admin/`
- [ ] T077 [US6] Implement user and append-only grant/revoke role-assignment operations in `apps/api-spring/src/main/java/com/elcathon/offerengine/identityaudit/admin/`
- [ ] T078 [P] [US6] Implement stream-version administration routes and full validation display in `apps/frontend-vibe/src/app/features/administration/streams/`
- [ ] T079 [P] [US6] Implement user/role assignment history and grant/revoke routes in `apps/frontend-vibe/src/app/features/administration/users/`
- [ ] T080 [US6] Pass the role matrix, publication immutability, retirement compatibility, and Admin-no-bypass evidence in `tests/e2e/specs/admin-stream-roles.spec.ts`

## Phase 9: Retirement, Coverage, And Release Proof

- [ ] T081 Remove old public controllers and fabricated run/admin/document/calculation/integration routes from `apps/api-spring/src/main/java/com/elcathon/offerengine/` after replacement operation parity passes
- [ ] T082 Remove prototype graph, blueprint, flow, training, suggestion, fabricated viewer, and obsolete admin routes from `apps/frontend-vibe/src/app/`
- [ ] T083 Remove `apps/frontend-crafted/` and its workspace, Compose, CORS, Taskfile, CI, Dependabot, docs, and Playwright references
- [ ] T084 Remove Neo4j volumes/services and inactive topology references from `infra/compose/`, `.env.example`, and runtime scripts while retaining migration history in ADRs
- [ ] T085 Align Spring/FastAPI ports, environment keys, Actuator health, Compose dependencies, and native profiles in `apps/api-spring/src/main/resources/`, `infra/compose/`, and `.env.example`
- [ ] T086 Replace duplicated smoke configuration with all 42 public operation positive/negative cases in `tests/e2e/specs/public-api.spec.ts`
- [ ] T087 Implement all route-state, compatibility-retirement, transition-branch, role-journey, console, responsive, and accessibility evidence from `tests/e2e/manifests/` across `tests/e2e/specs/`
- [ ] T088 Configure Angular Vitest unit tests, ESLint, coverage thresholds, and frontend regression tests in `apps/frontend-vibe/angular.json`, `apps/frontend-vibe/package.json`, and `apps/frontend-vibe/src/**/*.spec.ts`
- [ ] T089 Configure JaCoCo and PostgreSQL/MinIO integration thresholds in `apps/api-spring/pom.xml` and renderer coverage thresholds in `apps/docgen-fastapi/pyproject.toml`
- [ ] T090 Update `Taskfile.yml`, root package scripts, `.github/workflows/ci.yml`, `README.md`, `docs/local-development.md`, `docs/ci-cd.md`, and wiki runtime pages to the verified single-product command surface
- [ ] T091 Run public/docgen contract lint, generated-client drift, Spring runtime operation parity, migration, and renderer determinism commands from `specs/003-offer-generation/quickstart.md`
- [ ] T092 Run Spring, FastAPI, Angular unit/build/lint, Compose, and full Chromium/API Playwright suites and record exact results in `specs/003-offer-generation/verification.md`
- [ ] T093 Update `requirements-traceability.md` and `test-matrix.md` from the actual release report only after every mapped evidence ID passes and verify exactly 100 percent
- [ ] T094 Run `gitnexus analyze --name elcathon --index-only /home/uwaisix/elcathon`, `gitnexus status`, and `gitnexus detect-changes --scope all`, then document residual risk in `specs/003-offer-generation/verification.md`

## Dependencies And Parallel Lanes

- Phase 1 precedes Phase 2; Phase 2 blocks all story implementation.
- US1 is the executable foundation for US2, US3, US4, and US5.
- US2 promotion precedes US3 gates and approval.
- US3 completed evidence precedes final US4 manifest reconstruction.
- US5 live-mode work can proceed after the US1 generation port exists.
- US6 administration can proceed after Phase 2 and merges before release proof.
- Backend, renderer, frontend, and Playwright lanes use isolated worktrees and disjoint write scopes.
- Retirement occurs only after replacement routes and operations pass their mapped evidence.

## Release Criteria

The feature is complete only when T001 through T094 are checked, both contracts resolve all
references, generated output is clean, component coverage thresholds pass, all 321 evidence IDs are
covered, the 266 matrix rows report `COVERED`, and GitNexus reports the final indexed commit.
