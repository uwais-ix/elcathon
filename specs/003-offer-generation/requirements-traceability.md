# Requirements Traceability: Traceable Offer Generation

**Feature**: `003-offer-generation`
**Evidence status date**: 2026-07-10
**Implementation status**: Planned; no row below is implemented or release evidence yet.

## Coverage Contract

This matrix is the authoritative mapping from the feature specification to planned Playwright
evidence. A row is **mapped** when it has one stable test ID and an executable owner. It is
**covered** only after that test runs without skip, quarantine, focus, unexpected browser error,
or unexpected request failure and all listed assertions pass. Request fixtures may arrange state
and inspect durable evidence, but user-visible actions and outcomes are exercised in the browser.

<!-- coverage: requirements-total=68 requirements-mapped=68 requirements-covered=0 scenarios-total=48 scenarios-mapped=48 scenarios-covered=0 -->

| Inventory | Total | Mapped to stable test ID | Executable and passing | Uncovered |
|-----------|------:|-------------------------:|-----------------------:|----------:|
| Functional requirements | 68 | 68 | 0 | 68 |
| Acceptance scenarios | 48 | 48 | 0 | 48 |

Status values are intentionally limited to `PLANNED/UNCOVERED` and `COVERED`. Creating a test file
does not change a row to `COVERED`; only a release evidence run may do that.

## Functional Requirement Matrix

| Requirement | Acceptance mapping | Role | Browser assertion and durable proof | Planned test ID | Deterministic setup or fault injection | Status |
|-------------|--------------------|------|-------------------------------------|-----------------|----------------------------------------|--------|
| FR-001 | All 48 scenarios | All | Only the canonical product shell exposes every in-scope workflow; retired surfaces are unreachable | `PW-FR-001` | Route manifest plus canonical frontend build | PLANNED/UNCOVERED |
| FR-002 | US6-AS1, US6-AS2, US6-AS3 | Admin | Stream editor persists inputs, deliverables, policies, gates, and pinned configuration references | `PW-FR-002` | Admin actor; complete and incomplete stream drafts | PLANNED/UNCOVERED |
| FR-003 | US6-AS1 | Admin | Publish rejection lists every invalid or missing definition and creates no published version | `PW-FR-003` | Draft fixture with multiple independent validation faults | PLANNED/UNCOVERED |
| FR-004 | US6-AS2, US6-AS3 | Admin | Published fields are read-only and mutation returns denial without changing the version hash | `PW-FR-004` | Published stream fixture; mutation snapshot before/after | PLANNED/UNCOVERED |
| FR-005 | US6-AS3, US6-AS4 | Admin | Change action creates a successor linked to its immutable predecessor | `PW-FR-005` | Published v1 and deterministic successor payload | PLANNED/UNCOVERED |
| FR-006 | US1-AS1, US6-AS4 | Author | Offer details retain the exact stream version ID and definition hash after a successor publishes | `PW-FR-006` | Published v1, offer pinned to v1, then publish v2 | PLANNED/UNCOVERED |
| FR-007 | US6-AS5 | Admin, Author | Retired version disappears from new-offer selection while its existing offer remains readable | `PW-FR-007` | Offer pinned to v1; retire v1; published v2 | PLANNED/UNCOVERED |
| FR-008 | US1-AS1, US3-AS7 | Author, Approver | First-stream deliverable list contains web offer, DOCX, XLSX, and traceability manifest | `PW-FR-008` | Published `light_maintenance_response` v1 | PLANNED/UNCOVERED |
| FR-009 | US3-AS11 | Approver | Completion appears only when all four deliverables and approval reference one revision ID | `PW-FR-009` | Completed export fixture plus one mismatched-revision fault | PLANNED/UNCOVERED |
| FR-010 | US1-AS5, US1-AS7 | Author | Each source version shows immutable SHA-256 integrity evidence | `PW-FR-010` | Curated Windows-safe DOCX/XLSX inputs with known hashes | PLANNED/UNCOVERED |
| FR-011 | US1-AS7 | Author | Replacement creates a new source version while old revision citations still open the prior version | `PW-FR-011` | Generated revision cited to source v1; replace with v2 | PLANNED/UNCOVERED |
| FR-012 | US1-AS2 | Author | Generate remains disabled or rejected until every required source is successfully processed | `PW-FR-012` | Offer with one missing, one processing, and one failed required input | PLANNED/UNCOVERED |
| FR-013 | US1-AS2, US1-AS8 | Author | Failed source identifies action, cause, and valid retry/replace recovery | `PW-FR-013` | Extractor failure switch for one source version | PLANNED/UNCOVERED |
| FR-014 | US1-AS3, US5-AS1 | Author, Reviewer | Generation and regeneration require an explicit LIVE or REPLAY selection | `PW-FR-014` | Ready offer; form starts with no selected mode | PLANNED/UNCOVERED |
| FR-015 | US5-AS3, US5-AS5 | Author, Reviewer | Attempt retains selected mode on failure and no output from the other adapter appears | `PW-FR-015` | Separate live-provider and replay-package failures; adapter call counters | PLANNED/UNCOVERED |
| FR-016 | US1-AS3, US2-AS2 | Author, Reviewer | A persisted attempt ID and pending/running state are visible before execution completes | `PW-FR-016` | Pausable generation worker barrier | PLANNED/UNCOVERED |
| FR-017 | US4-AS2, US5-AS2 | Authorized user | Attempt detail shows complete mode/configuration/input/timing/usage/output/failure provenance | `PW-FR-017` | Seed one successful LIVE and one failed REPLAY attempt | PLANNED/UNCOVERED |
| FR-018 | US1-AS4, US1-AS9 | Author | Success creates a new revision ID and immutable content hash | `PW-FR-018` | Successful replay package with known normalized output | PLANNED/UNCOVERED |
| FR-019 | US1-AS8, US5-AS3 | Author | Failed attempt has no successful revision and UI never renders success | `PW-FR-019` | Provider invalid-output and timeout faults; revision count snapshot | PLANNED/UNCOVERED |
| FR-020 | US1-AS8, US3-AS9 | Authorized initiating role | Retry returns a distinct attempt ID while the original remains unchanged | `PW-FR-020` | One terminal failed generation and one failed export | PLANNED/UNCOVERED |
| FR-021 | US5-AS4 | Author | Repeated replay shows identical normalized output, retrieval, and trace hashes | `PW-FR-021` | Fixed clock, package, sources, retrieval snapshot; run 100 times in API setup | PLANNED/UNCOVERED |
| FR-022 | US1-AS4, US1-AS6 | Author, Reviewer | Web offer exposes stable independently selectable content-unit identities | `PW-FR-022` | Replay output with section, claim, risk, and pricing-row units | PLANNED/UNCOVERED |
| FR-023 | US1-AS5 | Authorized user | Citation detail shows exact source-version ID and typed precise locator | `PW-FR-023` | DOCX page/paragraph and XLSX sheet/cell citation fixtures | PLANNED/UNCOVERED |
| FR-024 | US1-AS5 | Authorized user | Citation detail includes bounded supporting excerpt and support type | `PW-FR-024` | Known excerpt fixture including contradictory support | PLANNED/UNCOVERED |
| FR-025 | US1-AS5, US4-AS1 | Authorized user | Keyboard action navigates from content unit to exact citation evidence and back | `PW-FR-025` | Cited revision with resolvable retained object | PLANNED/UNCOVERED |
| FR-026 | US1-AS6 | Author, Reviewer | Unsupported units have semantic text/icon treatment understandable without color | `PW-FR-026` | Revision containing supported, partial, and unsupported units | PLANNED/UNCOVERED |
| FR-027 | US3-AS1, US3-AS2 | Reviewer, Approver | Citation-completeness blocking gate prevents progression and explains affected units | `PW-FR-027` | Revision below pinned citation threshold | PLANNED/UNCOVERED |
| FR-028 | US1-AS5, US4-AS1 | Authorized user | Citation evidence renders structured source, locator, excerpt, support, and hash fields | `PW-FR-028` | Citation record with every structured field | PLANNED/UNCOVERED |
| FR-029 | US4-AS1, US4-AS4 | Authorized user | Trace graph/list links offer, sources, attempts, revisions, feedback, gates, approval, and export | `PW-FR-029` | Completed offer with one feedback cycle and failed retry history | PLANNED/UNCOVERED |
| FR-030 | US4-AS3, US4-AS6 | Authorized user | Refresh reconstructs current state while immutable chronological decisions remain unchanged | `PW-FR-030` | Ledger fixture plus projection rebuild hook | PLANNED/UNCOVERED |
| FR-031 | US2-AS1 | Reviewer | Feedback form and resulting record identify revision and optional exact content unit | `PW-FR-031` | Active revision with stable content-unit keys | PLANNED/UNCOVERED |
| FR-032 | US2-AS1 | Reviewer | Saved feedback shows category, severity, requested change, expected outcome, actor, and time | `PW-FR-032` | Fixed clock and Reviewer principal | PLANNED/UNCOVERED |
| FR-033 | US2-AS2 | Reviewer | Regenerate creates a distinct attempt whose base revision is the selected target | `PW-FR-033` | Active revision plus valid feedback | PLANNED/UNCOVERED |
| FR-034 | US2-AS3 | Reviewer | Candidate detail links base, feedback, source versions, retrieval snapshot, and attempt | `PW-FR-034` | Successful deterministic feedback replay | PLANNED/UNCOVERED |
| FR-035 | US2-AS3, US2-AS5 | Reviewer | Completed candidate remains non-active until explicit promotion | `PW-FR-035` | Successful candidate and active-revision snapshot | PLANNED/UNCOVERED |
| FR-036 | US2-AS4 | Reviewer | Comparison displays content, citation, unsupported-unit, and gate-impact deltas | `PW-FR-036` | Base/candidate fixture with one delta of each type | PLANNED/UNCOVERED |
| FR-037 | US2-AS5, US2-AS6 | Reviewer | Promote/reject requires reason and persists explicit actor decision | `PW-FR-037` | Two independent candidate offers for promote and reject branches | PLANNED/UNCOVERED |
| FR-038 | US2-AS5 | Reviewer | Promotion leaves exactly one active revision while prior active revision remains in history | `PW-FR-038` | Offer with active base and promotable candidate | PLANNED/UNCOVERED |
| FR-039 | US2-AS7 | Reviewer | Concurrent candidate from old base becomes STALE and promotion is unavailable | `PW-FR-039` | Paused attempt A; promote candidate B before A completes | PLANNED/UNCOVERED |
| FR-040 | US2-AS9 | Reviewer, Author | Accepted offer-specific feedback does not alter unrelated offer output/configuration hashes | `PW-FR-040` | Two offers sharing stream/package; feedback only on first | PLANNED/UNCOVERED |
| FR-041 | US2-AS5, US3-AS10 | Reviewer, Approver | Newly promoted revision shows fresh pending gates and no inherited approval | `PW-FR-041` | Previously approved base plus new candidate | PLANNED/UNCOVERED |
| FR-042 | US3-AS1 | Reviewer | Gate attempt/results identify exact revision, stream version, definitions, inputs, and time | `PW-FR-042` | Fixed-clock promoted revision with blocking/advisory gates | PLANNED/UNCOVERED |
| FR-043 | US3-AS2, US3-AS3 | Reviewer, Approver | UI semantically distinguishes blocking failures from advisory warnings | `PW-FR-043` | Gate attempt containing PASS, FAIL, WARNING, and ERROR | PLANNED/UNCOVERED |
| FR-044 | US3-AS2 | Approver | Blocking failure disables/rejects approval and export; durable state is unchanged | `PW-FR-044` | Failed blocking gate; approval/export state snapshots | PLANNED/UNCOVERED |
| FR-045 | US3-AS3 | Reviewer, Approver | Advisory warning requires a nonblank reasoned acknowledgement before eligibility | `PW-FR-045` | Passing blocking gates plus unacknowledged warning | PLANNED/UNCOVERED |
| FR-046 | US3-AS4 | Approver | Only active promoted revision with complete passing gates enters approval | `PW-FR-046` | Candidate, stale, rejected, and active gated revisions | PLANNED/UNCOVERED |
| FR-047 | US3-AS4 | Approver | Approval/rejection detail shows exact revision, actor, time, outcome, and reason | `PW-FR-047` | Independent Approver; fixed clock; approve and reject offers | PLANNED/UNCOVERED |
| FR-048 | US3-AS5 | Approver | Author or promoter receives separation denial and no approval row is created | `PW-FR-048` | Same actor holds Author/Reviewer/Approver; state snapshot | PLANNED/UNCOVERED |
| FR-049 | US3-AS5 | Multi-role user | Multiple assigned roles cannot bypass actor-level author/promoter checks | `PW-FR-049` | One principal assigned all four roles | PLANNED/UNCOVERED |
| FR-050 | US3-AS10 | Reviewer, Approver | New revision has no approval/export eligibility inherited from approved predecessor | `PW-FR-050` | Approved/exported revision followed by new candidate promotion | PLANNED/UNCOVERED |
| FR-051 | US3-AS6, US3-AS11 | Approver | Export request and assets identify only approved revision and pinned definitions | `PW-FR-051` | Approved revision plus newer unapproved candidate | PLANNED/UNCOVERED |
| FR-052 | US3-AS2, US3-AS6 | Approver | Export action is denied before valid gates/approval with zero export attempts | `PW-FR-052` | Offers in pre-gate, failed-gate, and unapproved states | PLANNED/UNCOVERED |
| FR-053 | US3-AS8 | Approver | Renderer/storage failure remains failed and exposes no fabricated URL, checksum, or placeholder | `PW-FR-053` | DOCX renderer and XLSX storage failure switches | PLANNED/UNCOVERED |
| FR-054 | US3-AS7, US3-AS8, US3-AS9 | Approver | Export history retains attempt/asset status, checksum, revision, and failure metadata | `PW-FR-054` | One success, partial failure, and retry chain | PLANNED/UNCOVERED |
| FR-055 | US3-AS9 | Approver | Export retry creates a distinct attempt and leaves prior attempt/assets unchanged | `PW-FR-055` | Terminal partial export plus new idempotency key | PLANNED/UNCOVERED |
| FR-056 | US3-AS7, US4-AS4 | Authorized user | Manifest reconstructs full lineage and every asset integrity identifier verifies | `PW-FR-056` | Completed offer; download and parse canonical manifest JSON | PLANNED/UNCOVERED |
| FR-057 | US3-AS10 | Authorized user | Superseded package remains in history but current badge/download points only to current approval | `PW-FR-057` | Two approval/export cycles on successive revisions | PLANNED/UNCOVERED |
| FR-058 | US6-AS6, US6-AS7 | All | Role-appropriate actions/routes are available and protected actions are absent or denied | `PW-FR-058` | Separate Author, Reviewer, Approver, Admin storage states | PLANNED/UNCOVERED |
| FR-059 | US6-AS6 | Unauthorized user | Protected command returns denial, changes no business rows, and appends rejected audit evidence | `PW-FR-059` | Baseline entity counts and wrong-role principal | PLANNED/UNCOVERED |
| FR-060 | US6-AS7 | Admin | Admin-only principal cannot promote, acknowledge, approve, or export | `PW-FR-060` | Admin-only principal and offers at each governed state | PLANNED/UNCOVERED |
| FR-061 | US4-AS5, US6-AS6 | All, system process | Every mutation/automated decision/failed protected action appears once in append-only audit | `PW-FR-061` | Correlation-scoped journey containing success, rejection, and failure | PLANNED/UNCOVERED |
| FR-062 | US4-AS5 | Authorized auditor | Audit detail shows actor/process, initiator, time, action, record, correlation, outcome, reason | `PW-FR-062` | Fixed-clock user and system audit events with same correlation ID | PLANNED/UNCOVERED |
| FR-063 | US4-AS6 | Authorized user | Historical delete/mutation is rejected; correction appears as new evidence | `PW-FR-063` | Attempt mutations against source/revision/decision/export history | PLANNED/UNCOVERED |
| FR-064 | US1-AS3, US5-AS2, US3-AS8 | All | Source, generation, gate, and export operations expose persisted pending/running/terminal status | `PW-FR-064` | Pausable workers and fixed status transition hooks | PLANNED/UNCOVERED |
| FR-065 | US1-AS8, US3-AS9 | All | Reload/resume restores exact operation and repeated transport command does not duplicate it | `PW-FR-065` | Stable idempotency key; reload during each long operation | PLANNED/UNCOVERED |
| FR-066 | US1-AS2, US1-AS8, US3-AS8 | All | Error state names failed action and offers only valid recovery for current state | `PW-FR-066` | Validation, provider, renderer, storage, and network fault catalog | PLANNED/UNCOVERED |
| FR-067 | US1-AS8, US3-AS8, US5-AS3 | All | Failed/incomplete operation never shows success toast, complete badge, or usable fake asset | `PW-FR-067` | Global success-message trap plus failure switches | PLANNED/UNCOVERED |
| FR-068 | All primary journeys | All | Core flows pass keyboard-only, focus, semantic-name, and non-color assertions | `PW-FR-068` | Chromium keyboard fixture and automated accessibility scan | PLANNED/UNCOVERED |

## Acceptance Scenario Matrix

| Scenario | Role | Browser-visible obligation and durable proof | Target route | Planned test ID | Deterministic setup or fault injection | Status |
|----------|------|----------------------------------------------|--------------|-----------------|----------------------------------------|--------|
| US1-AS1 | Author | Created offer displays and persists exact published stream version and four deliverables | `/offers/new`, `/offers/:offerId/sources` | `PW-US1-AS1` | Published first-stream v1 | PLANNED/UNCOVERED |
| US1-AS2 | Author | Generate is blocked and all missing/failed mandatory inputs are named | `/offers/:offerId/workspace` | `PW-US1-AS2` | One missing and one failed required input | PLANNED/UNCOVERED |
| US1-AS3 | Author | REPLAY attempt exists before execution and mode is explicit | `/offers/:offerId/workspace` | `PW-US1-AS3` | Ready offer; pausable replay worker | PLANNED/UNCOVERED |
| US1-AS4 | Author | Successful result shows structured units, revision ID, and status | `/offers/:offerId/workspace` | `PW-US1-AS4` | Successful replay package | PLANNED/UNCOVERED |
| US1-AS5 | Author | Citation opens exact source/version/locator/excerpt/hash evidence | `/offers/:offerId/revisions/:revisionId` | `PW-US1-AS5` | Known DOCX and XLSX citations | PLANNED/UNCOVERED |
| US1-AS6 | Author | Unsupported content is explicitly and semantically marked | `/offers/:offerId/revisions/:revisionId` | `PW-US1-AS6` | Mixed support-status revision | PLANNED/UNCOVERED |
| US1-AS7 | Author | Replacement creates v2 while historical citation remains on v1 | `/offers/:offerId/sources`, `/offers/:offerId/revisions/:revisionId` | `PW-US1-AS7` | Revision cited to v1; replacement bytes v2 | PLANNED/UNCOVERED |
| US1-AS8 | Author | Failed attempt is visible, creates no revision, retry creates distinct attempt | `/offers/:offerId/workspace` | `PW-US1-AS8` | Replay execution failure then successful retry | PLANNED/UNCOVERED |
| US1-AS9 | Author | Direct correction creates manual child revision with actor/reason/citation delta | `/offers/:offerId/revisions/:revisionId` | `PW-US1-AS9` | Active revision and deterministic edit | PLANNED/UNCOVERED |
| US2-AS1 | Reviewer | Feedback record contains exact target, category, severity, change, and outcome | `/offers/:offerId/revisions/:revisionId` | `PW-US2-AS1` | Active revision with target content unit | PLANNED/UNCOVERED |
| US2-AS2 | Reviewer | Regeneration attempt targets selected base; base bytes/hash stay unchanged | `/offers/:offerId/workspace` | `PW-US2-AS2` | Feedback plus base hash snapshot | PLANNED/UNCOVERED |
| US2-AS3 | Reviewer | Candidate links base, feedback, sources, and attempt | `/offers/:offerId/compare/:baseId/:candidateId` | `PW-US2-AS3` | Successful feedback replay | PLANNED/UNCOVERED |
| US2-AS4 | Reviewer | Compare view shows content, citation, unsupported, and gate-impact deltas | `/offers/:offerId/compare/:baseId/:candidateId` | `PW-US2-AS4` | Four-kind comparison fixture | PLANNED/UNCOVERED |
| US2-AS5 | Reviewer | Reasoned promotion activates candidate and retains previous active in history | `/offers/:offerId/compare/:baseId/:candidateId` | `PW-US2-AS5` | Promotable candidate | PLANNED/UNCOVERED |
| US2-AS6 | Reviewer | Reasoned rejection remains traceable and cannot progress | `/offers/:offerId/compare/:baseId/:candidateId` | `PW-US2-AS6` | Rejectable candidate | PLANNED/UNCOVERED |
| US2-AS7 | Reviewer | Candidate completing from old base is STALE and requires explicit review | `/offers/:offerId/compare/:baseId/:candidateId` | `PW-US2-AS7` | Controlled concurrent promotion | PLANNED/UNCOVERED |
| US2-AS8 | Reviewer | Feedback retains failed attempt while earlier revisions remain usable | `/offers/:offerId/workspace` | `PW-US2-AS8` | Feedback replay failure | PLANNED/UNCOVERED |
| US2-AS9 | Reviewer, Author | Accepted feedback does not alter unrelated offer generation | `/offers/:offerId/workspace` | `PW-US2-AS9` | Two same-stream offers; feedback on one | PLANNED/UNCOVERED |
| US3-AS1 | Reviewer | Gate evidence pins revision, stream, definition, inputs, and time | `/offers/:offerId/governance` | `PW-US3-AS1` | Promoted revision; fixed-clock gate run | PLANNED/UNCOVERED |
| US3-AS2 | Approver | Failed blocking gate prevents approval/export and shows every reason | `/offers/:offerId/governance`, `/offers/:offerId/exports` | `PW-US3-AS2` | Multiple failed blocking gates | PLANNED/UNCOVERED |
| US3-AS3 | Approver | Reasoned warning acknowledgements enable eligibility only when blocking gates pass | `/offers/:offerId/governance` | `PW-US3-AS3` | Passing blockers plus two warnings | PLANNED/UNCOVERED |
| US3-AS4 | Approver | Eligible independent approval creates immutable decision on exact revision | `/offers/:offerId/governance` | `PW-US3-AS4` | Independent Approver; passing gates | PLANNED/UNCOVERED |
| US3-AS5 | Multi-role Approver | Author/promoter approval is rejected despite multiple roles and mutates nothing | `/offers/:offerId/governance` | `PW-US3-AS5` | Principal with Author, Reviewer, Approver | PLANNED/UNCOVERED |
| US3-AS6 | Approver | Export uses only approved revision and pinned stream deliverables | `/offers/:offerId/exports` | `PW-US3-AS6` | Approved revision plus newer candidate | PLANNED/UNCOVERED |
| US3-AS7 | Approver | Package has DOCX, XLSX, manifest and verified SHA-256 identifiers | `/offers/:offerId/exports` | `PW-US3-AS7` | Deterministic renderer/storage | PLANNED/UNCOVERED |
| US3-AS8 | Approver | Partial failure leaves offer incomplete, retains successes, and reports no placeholder | `/offers/:offerId/exports` | `PW-US3-AS8` | Fail XLSX after DOCX storage | PLANNED/UNCOVERED |
| US3-AS9 | Approver | Retry creates new export attempt; prior attempt/assets remain unchanged | `/offers/:offerId/exports` | `PW-US3-AS9` | Failed export plus new idempotency key | PLANNED/UNCOVERED |
| US3-AS10 | Reviewer, Approver | New promotion does not inherit old approval/export authority | `/offers/:offerId/governance`, `/offers/:offerId/exports` | `PW-US3-AS10` | Prior approved/exported revision; promote successor | PLANNED/UNCOVERED |
| US3-AS11 | Approver | Completion proves web offer, approval, DOCX, XLSX, manifest share revision ID | `/offers/:offerId/exports`, `/offers/:offerId/trace` | `PW-US3-AS11` | Completed offer and downloadable manifest | PLANNED/UNCOVERED |
| US4-AS1 | Authorized user | Content trace navigates citations, attempt, revision, and feedback | `/offers/:offerId/trace` | `PW-US4-AS1` | Revision with citation and feedback chain | PLANNED/UNCOVERED |
| US4-AS2 | Authorized user | Attempt trace displays complete success and failure provenance | `/offers/:offerId/trace` | `PW-US4-AS2` | Successful LIVE and failed REPLAY attempts | PLANNED/UNCOVERED |
| US4-AS3 | Authorized user | Revision lineage and decisions appear in stable chronological order | `/offers/:offerId/trace` | `PW-US4-AS3` | Generated, manual, promoted, rejected, stale revisions | PLANNED/UNCOVERED |
| US4-AS4 | Authorized user | Manifest identifies every lineage class and integrity identifier | `/offers/:offerId/trace` | `PW-US4-AS4` | Completed full-history offer | PLANNED/UNCOVERED |
| US4-AS5 | Authorized auditor | Audit entry exposes actor/process, time, entity, correlation, outcome, reason | `/admin/audit` | `PW-US4-AS5` | Correlated user/system events; fixed clock | PLANNED/UNCOVERED |
| US4-AS6 | Authorized user | Historical mutation/deletion fails; correction appends new evidence | `/offers/:offerId/trace` | `PW-US4-AS6` | Immutable-record mutation probes | PLANNED/UNCOVERED |
| US5-AS1 | Author | No execution mode means generation cannot start | `/offers/:offerId/workspace` | `PW-US5-AS1` | Ready offer; no default mode | PLANNED/UNCOVERED |
| US5-AS2 | Author | LIVE success shows actual provider/model/versions/usage/output hash | `/offers/:offerId/workspace` | `PW-US5-AS2` | Deterministic live-provider stub | PLANNED/UNCOVERED |
| US5-AS3 | Author | LIVE timeout/invalid output visibly fails and invokes no replay | `/offers/:offerId/workspace` | `PW-US5-AS3` | Live timeout and invalid-schema faults; adapter counters | PLANNED/UNCOVERED |
| US5-AS4 | Author | Same REPLAY package/inputs repeatedly yield matching output/trace hashes | `/offers/:offerId/workspace`, `/offers/:offerId/trace` | `PW-US5-AS4` | Fixed replay package; 100 executions | PLANNED/UNCOVERED |
| US5-AS5 | Author | Missing/mismatched replay package fails and invokes no live provider | `/offers/:offerId/workspace` | `PW-US5-AS5` | Missing package and input-hash mismatch; adapter counters | PLANNED/UNCOVERED |
| US5-AS6 | Author, Reviewer | Mode label is identical in workspace, history, comparison, and audit | `/offers/:offerId/workspace`, `/offers/:offerId/compare/:baseId/:candidateId`, `/offers/:offerId/trace` | `PW-US5-AS6` | Offer containing LIVE and REPLAY attempts | PLANNED/UNCOVERED |
| US6-AS1 | Admin | Invalid publication is blocked and all validation errors are rendered | `/admin/streams/:streamKey/versions/:streamVersionId` | `PW-US6-AS1` | Incomplete multi-error stream draft | PLANNED/UNCOVERED |
| US6-AS2 | Admin | Valid publication freezes version and exposes it to new-offer selection | `/admin/streams/:streamKey/versions/:streamVersionId`, `/offers/new` | `PW-US6-AS2` | Valid unpublished draft | PLANNED/UNCOVERED |
| US6-AS3 | Admin | Editing published version creates linked successor instead of mutation | `/admin/streams/:streamKey/versions/:streamVersionId` | `PW-US6-AS3` | Published stream v1 | PLANNED/UNCOVERED |
| US6-AS4 | Admin, Author | Existing offer stays pinned/reproducible after successor publication | `/admin/streams/:streamKey/versions/:streamVersionId`, `/offers/:offerId/trace` | `PW-US6-AS4` | Offer on v1; publish v2 | PLANNED/UNCOVERED |
| US6-AS5 | Admin, Author | Retired version cannot create new offer; existing offer stays readable | `/admin/streams/:streamKey/versions/:streamVersionId`, `/offers/new`, `/offers/:offerId/trace` | `PW-US6-AS5` | Existing v1 offer; retire v1 | PLANNED/UNCOVERED |
| US6-AS6 | Wrong-role user | Protected action is denied, mutates nothing, and creates audit evidence | Every protected route | `PW-US6-AS6` | Role matrix and before/after state snapshots | PLANNED/UNCOVERED |
| US6-AS7 | Admin | Admin alone cannot bypass review, gates, approval, or export | Protected offer routes | `PW-US6-AS7` | Admin-only principal and offers at governed states | PLANNED/UNCOVERED |

## Executable Owners

| Test ID prefix | Planned spec owner |
|----------------|--------------------|
| FR-001..FR-013, US1, US6 | `author-offer-generation.spec.ts`, `admin-stream-roles.spec.ts` |
| FR-014..FR-030, US5 | `execution-modes.spec.ts`, `traceability-audit.spec.ts` |
| FR-031..FR-041, US2 | `reviewer-feedback-loop.spec.ts` |
| FR-042..FR-057, US3 | `approver-governance-export.spec.ts` |
| FR-058..FR-068, US4 | `admin-stream-roles.spec.ts`, `traceability-audit.spec.ts`, every journey spec |

The Playwright implementation SHOULD attach all satisfied IDs to test metadata so one executable
case may prove several rows without duplicating browser work. The coverage validator MUST reject
unknown IDs, duplicate ownership, missing IDs, nonterminal results, and any status claimed as
`COVERED` without a passing executable result.
