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

- [x] T001 Copy the canonical contracts without drift to `apps/api-spring/src/main/resources/openapi/public-api.yaml` and `apps/docgen-fastapi/openapi/docgen-api.yaml`
- [x] T002 [P] Add root npm workspaces and scripts for `apps/frontend-vibe`, `packages/api-client`, and `tests/e2e` in `package.json` and `pnpm-workspace.yaml`
- [x] T003 [P] Configure reproducible `openapi-typescript` schema generation and typed Fetch transport in `packages/api-client/package.json` and `packages/api-client/src/`
- [x] T004 [P] Add curated Windows-safe requirement and pricing sources plus replay metadata in `packages/shared-fixtures/light-maintenance-response-v1/` and `tests/e2e/fixtures/sources/`
- [x] T005 Define canonical route, transition, and role manifests in `tests/e2e/manifests/` and derive operation evidence from `specs/003-offer-generation/contracts/public-api.yaml`
- [x] T006 [P] Add owner-copy, semantic OpenAPI, and non-mutating generated-client drift checks in `scripts/check-contract-drift.mjs`, `package.json`, and `packages/api-client/package.json`
- [x] T007 [P] Configure Springdoc and exact runtime operation/retired-route parity in `apps/api-spring/pom.xml` and `apps/api-spring/src/test/java/com/elcathon/offerengine/v1/BackendContractIntegrationTest.java`
- [x] T008 [P] Add the deterministic renderer owner contract and coverage dependencies in `apps/docgen-fastapi/openapi/docgen-api.yaml` and `apps/docgen-fastapi/pyproject.toml`
- [x] T009 Record retired controllers, routes, apps, Compose services, CI jobs, and retained migration history in `specs/003-offer-generation/retirement-inventory.md`
- [x] T010 Document canonical contract, generated-client, runtime-parity, and renderer checks in `specs/003-offer-generation/quickstart.md`

## Phase 2: Shared Foundations

**Checkpoint**: No user-story work starts until these shared contracts, security, storage, and
evidence fixtures are executable.

- [x] T011 [P] Add H2 fast-ledger schema and immutable-history integration assertions in `apps/api-spring/src/test/resources/schema-test.sql` and `apps/api-spring/src/test/java/com/elcathon/offerengine/v1/OfferLifecycleIntegrationTest.java`
- [x] T012 [P] Add authorization, idempotency, typed-problem, and audit coverage in `apps/api-spring/src/test/java/com/elcathon/offerengine/v1/AdministrationIntegrationTest.java` and `apps/api-spring/src/test/java/com/elcathon/offerengine/v1/BackendContractIntegrationTest.java`
- [x] T013 [P] Add source/export checksum and authorized-download coverage in `apps/api-spring/src/test/java/com/elcathon/offerengine/v1/OfferLifecycleIntegrationTest.java` and `tests/e2e/specs/approver-governance-export.spec.ts`
- [x] T014 Add the canonical ledger and first-stream seed in `apps/api-spring/src/main/resources/db/migration/V4__offer_revision_ledger.sql`
- [x] T015 Implement injected time, SHA-256, correlation, receipts, and typed problems in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/common/` and `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/persistence/LedgerRepository.java`
- [x] T016 Implement JWT principal mapping, E2E-only deterministic actors, persisted role lookup, and authorization in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/config/` and `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/identity/`
- [x] T017 Implement append-only audit evidence and denied-command recording in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/application/AuditService.java`
- [x] T018 Implement the provider-neutral object port plus S3 and test adapters in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/integration/`
- [x] T019 Implement explicit live and replay execution paths with no mutual fallback in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/integration/LiveGenerationClient.java` and `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/application/OfferWorkflowService.java`
- [x] T020 Configure fast H2 tests plus Compose PostgreSQL/pgvector and MinIO E2E with deterministic actors, worker barriers, and fault controls in `apps/api-spring/src/test/resources/`, `infra/compose/`, and `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/testsupport/`
- [x] T021 [P] Configure the Angular generated client, actor session, route guards, typed problems, and correlation in `apps/frontend-vibe/src/app/core/`
- [x] T022 [P] Replace the prototype shell with accessible canonical navigation and route-level status in `apps/frontend-vibe/src/app/app.component.ts`, `apps/frontend-vibe/src/app/app.component.scss`, and `apps/frontend-vibe/src/app/app.routes.ts`
- [x] T023 [P] Configure isolated `chromium` and `api` Playwright projects with dynamic service ports in `tests/e2e/playwright.config.ts`
- [x] T024 [P] Implement isolated actors, API setup, fault injection, browser/request diagnostics, cleanup, and workflow fixtures in `tests/e2e/fixtures/`
- [x] T025 Implement static ownership and executed-result validators for all 321 evidence IDs in `tests/e2e/scripts/verify-evidence.mjs` and `tests/e2e/scripts/verify-evidence-results.mjs`
- [x] T026 Run foundation contract, security, storage, client, and evidence-validator tests and confirm their integrated results in `tests/e2e/test-results/results.json`

## Phase 3: User Story 1 - Source-Grounded Offer

**Goal**: An Author creates a pinned offer, uploads real checked sources, runs explicit replay, and
reviews immutable cited content.

**Independent Test**: `US1-AS1` through `US1-AS9` pass without live AI availability.

- [x] T027 [P] [US1] Add stream, offer, source-version, replacement, readiness, and extraction tests in `apps/api-spring/src/test/java/com/elcathon/offerengine/v1/OfferLifecycleIntegrationTest.java` and `apps/api-spring/src/test/java/com/elcathon/offerengine/v1/SourceExtractorTest.java`
- [x] T028 [P] [US1] Add replay, revision, manual-revision, content-unit, citation, and deterministic-identity tests in `apps/api-spring/src/test/java/com/elcathon/offerengine/v1/OfferLifecycleIntegrationTest.java`
- [x] T029 [P] [US1] Implement `PW-US1-AS1` through `PW-US1-AS9` and mapped `PW-FR-*` ownership in `tests/e2e/specs/author-offer-generation.spec.ts` and `tests/e2e/specs/route-states.spec.ts`
- [x] T030 [US1] Implement immutable stream-version queries and the `light_maintenance_response` seed in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/persistence/LedgerSeeder.java` and `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/application/OfferWorkflowService.java`
- [x] T031 [US1] Implement offer creation, stream-version pinning, legal state projection, and list/detail operations in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/application/OfferWorkflowService.java`
- [x] T032 [US1] Implement offer-locked multipart admission/version allocation/readiness, S3 write, SHA-256 verification, immutable replacement, and authorized retrieval in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/application/OfferWorkflowService.java` and `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/integration/`
- [x] T033 [US1] Complete typed extraction, model-scoped pgvector chunks, `EXACT_SOURCE_SCOPE`, supported historical configurations, full eligible-source snapshots, offer-scoped composite constraints, readiness, and visible failure in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/integration/SourceExtractor.java`, `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/persistence/RetrievalLedger.java`, and `apps/api-spring/src/main/resources/db/migration/V5__pgvector_retrieval.sql`
- [x] T034 [US1] Implement persisted replay attempts, guarded snapshot-FK consumption/projection, pinned inputs, deterministic validation, actor-serialized idempotency, atomic async claims, fresh-transaction persistence recovery, serialized admission/revision allocation, and failure without revision in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/application/OfferWorkflowService.java` and `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/application/WorkflowWorker.java`
- [x] T035 [US1] Implement immutable revisions, manual children, content units, structured citations, support status, and history in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/application/OfferWorkflowService.java` and `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/persistence/LedgerRepository.java`
- [x] T036 [P] [US1] Implement stream and offer-list routes in `apps/frontend-vibe/src/app/pages/streams.page.ts` and `apps/frontend-vibe/src/app/pages/offers.page.ts`
- [x] T037 [P] [US1] Implement offer creation and multipart source intake in `apps/frontend-vibe/src/app/pages/offer-create.page.ts` and `apps/frontend-vibe/src/app/pages/sources.page.ts`
- [x] T038 [US1] Implement explicit generation, persisted status, revision workspace, citation evidence, support markers, and manual correction in `apps/frontend-vibe/src/app/pages/workspace.page.ts` and `apps/frontend-vibe/src/app/pages/revision.page.ts`
- [x] T039 [US1] Pass US1 backend, component, refresh/idempotency, accessibility, and Playwright evidence in `tests/e2e/specs/author-offer-generation.spec.ts` with no unexpected browser or request errors

## Phase 4: User Story 2 - Governed AI Feedback

**Goal**: Reviewer feedback produces a candidate linked to an exact base; comparison and promotion
or rejection never overwrite history.

**Independent Test**: `US2-AS1` through `US2-AS9` pass, including failure, staleness, and isolation.

- [x] T040 [P] [US2] Add feedback, candidate, comparison, decision, offer-row concurrency, snapshot integrity, and cross-offer isolation tests in `apps/api-spring/src/test/java/com/elcathon/offerengine/v1/OfferLifecycleIntegrationTest.java` and `tests/e2e/specs/execution-modes.spec.ts`
- [x] T041 [P] [US2] Implement `PW-US2-AS1` through `PW-US2-AS9` and mapped `PW-FR-*` ownership in `tests/e2e/specs/reviewer-feedback-loop.spec.ts`
- [x] T042 [US2] Implement immutable structured feedback and feedback-to-attempt linkage in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/application/OfferWorkflowService.java`
- [x] T043 [US2] Apply pinned base revision and selected feedback to replay/live attempts without global mutation in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/application/OfferWorkflowService.java`
- [x] T044 [US2] Implement immutable candidates and base/source/attempt/feedback lineage in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/application/OfferWorkflowService.java`
- [x] T045 [US2] Implement content, citation, unsupported-content, and gate-impact comparison in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/application/OfferWorkflowService.java`
- [x] T046 [US2] Implement reasoned promotion/rejection, one-active-revision protection, and stale-candidate conflicts in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/application/OfferWorkflowService.java`
- [x] T047 [P] [US2] Implement structured feedback and regeneration controls in `apps/frontend-vibe/src/app/pages/workspace.page.ts`
- [x] T048 [US2] Implement keyboard-operable comparison, delta evidence, stale state, promotion, and rejection in `apps/frontend-vibe/src/app/pages/compare.page.ts`
- [x] T049 [US2] Pass US2 backend, concurrency, component, and Playwright evidence in `tests/e2e/specs/reviewer-feedback-loop.spec.ts` while proving unrelated offers retain identical configuration/output hashes

## Phase 5: User Story 3 - Gates, Approval, And Export

**Goal**: A promoted revision passes immutable gates, an independent actor approves it, and one
deterministic package is produced without fallback.

**Independent Test**: `US3-AS1` through `US3-AS11` pass, including partial failure and retry.

- [x] T050 [P] [US3] Add gate, acknowledgement, approval, separation, and transition tests in `apps/api-spring/src/test/java/com/elcathon/offerengine/v1/OfferLifecycleIntegrationTest.java`
- [x] T051 [P] [US3] Add renderer-contract, asset, manifest, partial-failure, retry, and checksum tests in `apps/api-spring/src/test/java/com/elcathon/offerengine/v1/OfferLifecycleIntegrationTest.java`
- [x] T052 [P] [US3] Add renderer contract, golden, malformed-input, and 100-repeat DOCX/XLSX determinism tests in `apps/docgen-fastapi/tests/`
- [x] T053 [P] [US3] Implement `PW-US3-AS1` through `PW-US3-AS11` and mapped `PW-FR-*` ownership in `tests/e2e/specs/approver-governance-export.spec.ts`
- [x] T054 [US3] Implement immutable gate attempts/results, blocking/advisory rules, complete-input hashes, and transitions in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/application/OfferWorkflowService.java`
- [x] T055 [US3] Implement reasoned acknowledgements and revision-specific approval/rejection with author/promoter separation in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/application/OfferWorkflowService.java`
- [x] T056 [US3] Implement the validated `/v1/render` contract, deterministic DOCX/XLSX layouts, frozen metadata, and normalized OOXML in `apps/docgen-fastapi/app/`
- [x] T057 [US3] Implement strict renderer response validation and typed dependency failure in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/integration/HttpRenderClient.java`
- [x] T058 [US3] Implement immutable export attempts/assets, S3 storage, partial failure, retry, and same-revision completion in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/application/OfferWorkflowService.java`
- [x] T059 [US3] Implement canonical trace-manifest construction, hashing, storage, and download verification in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/application/OfferWorkflowService.java`
- [x] T060 [P] [US3] Implement gate, acknowledgement, approval, rejection, and separation-denial UI in `apps/frontend-vibe/src/app/pages/governance.page.ts`
- [x] T061 [US3] Pass export history, partial failure, retry, checksum, authorized-download, component, and Playwright evidence in `apps/frontend-vibe/src/app/pages/exports.page.ts` and `tests/e2e/specs/approver-governance-export.spec.ts`

## Phase 6: User Story 4 - End-To-End Traceability

**Goal**: Authorized users reconstruct why every value and decision exists from persisted evidence.

**Independent Test**: `US4-AS1` through `US4-AS6` pass without fabricated graph data.

- [x] T062 [P] [US4] Add trace, audit filter, immutability, correlation, and manifest consistency tests in `apps/api-spring/src/test/java/com/elcathon/offerengine/v1/OfferLifecycleIntegrationTest.java` and `apps/api-spring/src/test/java/com/elcathon/offerengine/v1/AdministrationIntegrationTest.java`
- [x] T063 [P] [US4] Implement `PW-US4-AS1` through `PW-US4-AS6` and mapped `PW-FR-*` ownership in `tests/e2e/specs/traceability-audit.spec.ts`
- [x] T064 [US4] Implement relational offer-trace queries and chronological lineage assembly in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/application/OfferWorkflowService.java`
- [x] T065 [US4] Implement authorized audit filtering and tamper-evident event hashes in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/application/AuditService.java`
- [x] T066 [P] [US4] Implement navigable trace, citation, attempt, revision, decision, manifest, and Admin audit views in `apps/frontend-vibe/src/app/pages/trace.page.ts`, `apps/frontend-vibe/src/app/pages/revision.page.ts`, and `apps/frontend-vibe/src/app/pages/admin-audit.page.ts`
- [x] T067 [US4] Pass US4 immutable-history, trace reconstruction, audit, component, and Playwright evidence in `tests/e2e/specs/traceability-audit.spec.ts`

## Phase 7: User Story 5 - Explicit Live And Replay Modes

**Goal**: Live and replay execution are truthful, isolated, visible, and reproducible.

**Independent Test**: `US5-AS1` through `US5-AS6` pass with adapter call counters and 100 repeats.

- [x] T068 [P] [US5] Add live failure, replay determinism, mode isolation, provenance, and no-fallback tests in `apps/api-spring/src/test/java/com/elcathon/offerengine/v1/OfferLifecycleIntegrationTest.java`
- [x] T069 [P] [US5] Implement `PW-US5-AS1` through `PW-US5-AS6` and mapped `PW-FR-*` ownership in `tests/e2e/specs/execution-modes.spec.ts`
- [x] T070 [US5] Implement a configured live-provider HTTP adapter with pinned model parameters, strict nonblank typed output validation, usage metadata, and stable failure codes in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/integration/`
- [x] T071 [US5] Implement versioned replay-package identity and deterministic normalized output/trace hashes in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/application/OfferWorkflowService.java` and `packages/shared-fixtures/light-maintenance-response-v1/replay-package.json`
- [x] T072 [US5] Remove fixture fallback properties, the `application-ai.yml` profile, and the retired `apps/api-spring/src/main/java/com/elcathon/offerengine/skill/` package
- [x] T073 [US5] Pass immutable mode/provider/model/package/status, 100-replay, 100 timeout failures, invalid LIVE output, distinct-key admission, same-key replay, atomic worker claims, resume, and no-fallback evidence in `tests/e2e/specs/execution-modes.spec.ts` and `apps/api-spring/src/test/java/com/elcathon/offerengine/v1/application/WorkflowWorkerTest.java`

## Phase 8: User Story 6 - Stream And Role Governance

**Goal**: Admins manage valid immutable stream versions and role assignments without bypass power.

**Independent Test**: `US6-AS1` through `US6-AS7` pass for Admin and wrong-role actors.

- [x] T074 [P] [US6] Add stream draft/publication/successor/retirement and role-assignment tests in `apps/api-spring/src/test/java/com/elcathon/offerengine/v1/AdministrationIntegrationTest.java`
- [x] T075 [P] [US6] Implement `PW-US6-AS1` through `PW-US6-AS7` and mapped `PW-FR-*` ownership in `tests/e2e/specs/admin-stream-roles.spec.ts`
- [x] T076 [US6] Implement draft validation/update, publish freeze, linked successor, retirement, and pinned-offer compatibility in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/application/OfferWorkflowService.java`
- [x] T077 [US6] Implement user and append-only grant/revoke role operations in `apps/api-spring/src/main/java/com/elcathon/offerengine/v1/application/OfferWorkflowService.java`
- [x] T078 [P] [US6] Implement stream administration and complete validation display in `apps/frontend-vibe/src/app/pages/admin-streams.page.ts` and `apps/frontend-vibe/src/app/pages/admin-stream-version.page.ts`
- [x] T079 [P] [US6] Implement user/role assignment history and grant/revoke in `apps/frontend-vibe/src/app/pages/admin-users.page.ts`
- [x] T080 [US6] Pass the role matrix, publication immutability, retirement compatibility, and Admin-no-bypass evidence in `tests/e2e/specs/admin-stream-roles.spec.ts`

## Phase 9: Retirement, Coverage, And Release Proof

- [x] T081 Remove old public controllers and fabricated run/admin/document/calculation/integration packages from `apps/api-spring/src/main/java/com/elcathon/offerengine/` and assert their routes are unmapped in `apps/api-spring/src/test/java/com/elcathon/offerengine/v1/BackendContractIntegrationTest.java`
- [x] T082 Remove prototype graph, blueprint, flow, training, suggestion, fabricated viewer, and obsolete Admin routes from `apps/frontend-vibe/src/app/`
- [x] T083 Remove `apps/frontend-crafted/` and its workspace, Compose, CORS, Taskfile, CI, Dependabot, docs, and Playwright references
- [x] T084 Remove Neo4j volumes/services and active topology references from `infra/compose/`, `.env.example`, and runtime scripts while retaining historical ADRs
- [x] T085 Align Spring/FastAPI ports, environment keys, Actuator health, Compose dependencies, dynamic E2E ports, and native profiles in `apps/api-spring/src/main/resources/`, `infra/compose/`, `.env.example`, and `tests/e2e/playwright.config.ts`
- [x] T086 Replace duplicated smoke tests with all 42 public operation success/negative cases in `tests/e2e/specs/public-api.spec.ts`
- [x] T087 Implement route-state, retired-compatibility, transition, role, diagnostics, responsive, and accessibility ownership across `tests/e2e/specs/` and `tests/e2e/manifests/`
- [x] T088 Enforce Angular Vitest coverage floors of 15% statements, 15% branches, 6% functions, and 13% lines while retaining ESLint and regression tests in `apps/frontend-vibe/angular.json`, `apps/frontend-vibe/package.json`, and `apps/frontend-vibe/src/**/*.spec.ts`
- [x] T089 Enforce JaCoCo floors of 80% lines and 60% branches for fast H2 Spring tests, prove PostgreSQL/pgvector and MinIO in E2E diagnostics, and retain renderer floors of 90% lines and 80% branches in `apps/api-spring/pom.xml`, `tests/e2e/specs/execution-modes.spec.ts`, and `apps/docgen-fastapi/scripts/check_coverage.py`
- [x] T090 Update `Taskfile.yml`, root package scripts, `.github/workflows/ci.yml`, `README.md`, `docs/local-development.md`, `docs/ci-cd.md`, and wiki runtime pages to the single-product command surface
- [x] T091 Run public/docgen contract lint, generated-client drift, Spring runtime operation parity, migration, and renderer determinism commands from `specs/003-offer-generation/quickstart.md`
- [x] T092 Run Spring, FastAPI, Angular unit/build/lint, Compose, and full Chromium/API Playwright suites with final results in `tests/e2e/test-results/results.json`
- [x] T093 Update `requirements-traceability.md` and `test-matrix.md` from the actual release report only after every mapped evidence ID passes and verify exactly 100 percent
- [x] T094 Run `gitnexus analyze --name elcathon-003 --index-only /home/uwaisix/elcathon/.worktrees/003-offer-generation`, `gitnexus status`, and `gitnexus detect-changes --scope all --repo elcathon-003`; then record residual risk plus the SC-014 critical/major defect inventory and release sign-off in `specs/003-offer-generation/verification.md`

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
executed and covered, every matrix row reports `COVERED`, and GitNexus reports the final indexed
working tree with its base commit recorded. Implementation checkmarks record artifacts present on the feature branch; unchecked
verification/evidence tasks remain the release authority.
