# Playwright Test Matrix: Traceable Offer Generation

**Feature**: `003-offer-generation`
**Evidence status date**: 2026-07-10
**Implementation status**: Planned; all executable obligations are currently uncovered.

## Measurement Rules

The release coverage numerator is the number of listed obligation IDs with a passing, non-skipped
Playwright result. The denominator is every obligation ID in this document plus every `PW-FR-*`
and `PW-US*` ID in `requirements-traceability.md`. The validator MUST extract the Angular route
manifest and OpenAPI operation IDs, compare them with these tables, and fail before test execution
for missing, duplicate, unknown, focused, skipped, quarantined, or stale mappings.

One test may satisfy several IDs, but each ID has exactly one executable owner. API requests may
arrange deterministic preconditions and verify durable state. They do not replace browser actions
or browser-visible assertions. Every browser test installs guards for uncaught page errors,
unexpected console errors, unhandled requests, and unexpected HTTP failures.

<!-- coverage: routes=15 route-states=75 route-states-covered=0 route-compatibility=13 route-compatibility-covered=0 transitions=13 transition-branches=26 transition-branches-covered=0 role-journeys=7 role-journeys-covered=0 public-api-operations=42 public-api-branches=84 public-api-branches-covered=0 -->

## Release Route Manifest

These are the feature's release-active page routes. `/` redirects to `/streams`, `/admin` redirects
to `/admin/streams`, and the wildcard redirects to `/streams`; redirects have dedicated compatibility
tests and are not counted as page-state routes. Local failures remain on the affected page, while
`/error` handles unrecoverable navigation and bootstrap failures.

Each page route has five independent obligations: success (`S`), loading (`L`), empty (`E`), denial
(`D`), and failure (`F`). `PLANNED/UNCOVERED` is intentional until executable evidence passes.

| Route ID | Release-active route | Primary role | State | Obligation | Planned test ID | Deterministic setup/fault | Owner | Status |
|----------|----------------------|--------------|-------|------------|-----------------|---------------------------|-------|--------|
| RT-01 | `/streams` | Authenticated | S | Published stream catalog renders exact versions/statuses and usable create action | `PW-RT-01-S` | Seed first-stream v1 plus retired v0 | `author-offer-generation.spec.ts` | PLANNED/UNCOVERED |
| RT-01 | `/streams` | Authenticated | L | Delayed catalog shows named accessible progress without layout shift | `PW-RT-01-L` | Delay `listStreams` | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-01 | `/streams` | Authenticated | E | No published stream shows truthful empty state and no fabricated cards | `PW-RT-01-E` | Empty published-stream fixture | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-01 | `/streams` | Anonymous/denied | D | Access denial hides catalog and offers valid sign-in/recovery path | `PW-RT-01-D` | Missing/invalid E2E principal | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-01 | `/streams` | Authenticated | F | Typed catalog failure names action, preserves shell, and retries successfully | `PW-RT-01-F` | One-shot `listPublishedStreams` 503 | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-02 | `/offers/new` | Author | S | Author selects a published version and creates a pinned offer | `PW-RT-02-S` | Published first-stream v1 | `author-offer-generation.spec.ts` | PLANNED/UNCOVERED |
| RT-02 | `/offers/new` | Author | L | Delayed stream load prevents submit and exposes progress | `PW-RT-02-L` | Delay stream-selection response | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-02 | `/offers/new` | Author | E | No selectable versions explains why creation is unavailable | `PW-RT-02-E` | Only retired stream versions | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-02 | `/offers/new` | Wrong role | D | Non-Author cannot submit and protected data/action is not exposed | `PW-RT-02-D` | Reviewer-only principal | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-02 | `/offers/new` | Author | F | Create failure retains entered values, shows recovery, and reports no success | `PW-RT-02-F` | One-shot `createOffer` 503 | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-03 | `/offers/:offerId/sources` | Author | S | Required inputs, source versions, hashes, status, upload/replace actions render | `PW-RT-03-S` | Offer with processed v1 and replaceable source | `author-offer-generation.spec.ts` | PLANNED/UNCOVERED |
| RT-03 | `/offers/:offerId/sources` | Author | L | Source/version load and upload processing states are distinct and persisted | `PW-RT-03-L` | Delayed list plus pausable ingestion | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-03 | `/offers/:offerId/sources` | Author | E | Offer with no uploaded sources shows every required slot and next action | `PW-RT-03-E` | New pinned offer | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-03 | `/offers/:offerId/sources` | Wrong role | D | Reviewer/Approver cannot upload or replace and no mutation occurs | `PW-RT-03-D` | Reviewer principal; source count snapshot | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-03 | `/offers/:offerId/sources` | Author | F | Upload/processing failure identifies source and valid retry/replace action | `PW-RT-03-F` | Extractor failure for selected upload | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-04 | `/offers/:offerId/workspace` | Author, Reviewer | S | Active revision, attempts, explicit mode, content, and allowed actions render | `PW-RT-04-S` | IN_REVIEW offer with attempt history | `author-offer-generation.spec.ts` | PLANNED/UNCOVERED |
| RT-04 | `/offers/:offerId/workspace` | Author, Reviewer | L | Delayed workspace and running generation expose stable persisted progress | `PW-RT-04-L` | Delayed read plus pausable worker | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-04 | `/offers/:offerId/workspace` | Author | E | READY offer with no attempt/revision shows mode selection and truthful empty history | `PW-RT-04-E` | Fully ingested offer, no attempts | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-04 | `/offers/:offerId/workspace` | Unauthorized | D | Unassigned user cannot read offer content or invoke commands | `PW-RT-04-D` | Authenticated user outside offer scope | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-04 | `/offers/:offerId/workspace` | Authorized | F | Read/attempt failure remains visible, recoverable, and never fabricates revision | `PW-RT-04-F` | One-shot read 503 plus failed attempt | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-05 | `/offers/:offerId/revisions/:revisionId` | Authorized | S | Exact immutable revision, units, citations, support status, and lineage render | `PW-RT-05-S` | Revision with mixed support and citations | `traceability-audit.spec.ts` | PLANNED/UNCOVERED |
| RT-05 | `/offers/:offerId/revisions/:revisionId` | Authorized | L | Delayed revision/evidence load exposes labeled progress | `PW-RT-05-L` | Delay revision and citation reads | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-05 | `/offers/:offerId/revisions/:revisionId` | Authorized | E | Valid revision with no optional feedback/citations states absence truthfully | `PW-RT-05-E` | Manual unsupported revision | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-05 | `/offers/:offerId/revisions/:revisionId` | Unauthorized | D | Unauthorized user sees no revision content and no evidence leaks | `PW-RT-05-D` | User outside offer scope | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-05 | `/offers/:offerId/revisions/:revisionId` | Authorized | F | Missing retained source/evidence explains unavailable proof without changing revision | `PW-RT-05-F` | Object read failure for citation | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-06 | `/offers/:offerId/compare/:baseId/:candidateId` | Reviewer | S | Four comparison dimensions and promote/reject/stale semantics render | `PW-RT-06-S` | Base/candidate with all delta types | `reviewer-feedback-loop.spec.ts` | PLANNED/UNCOVERED |
| RT-06 | `/offers/:offerId/compare/:baseId/:candidateId` | Reviewer | L | Delayed comparison snapshot shows progress and disables decisions | `PW-RT-06-L` | Delay comparison response | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-06 | `/offers/:offerId/compare/:baseId/:candidateId` | Reviewer | E | Identical candidate states no material differences without hiding identities | `PW-RT-06-E` | Base/candidate equal normalized content | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-06 | `/offers/:offerId/compare/:baseId/:candidateId` | Wrong role | D | Author/Approver cannot promote/reject and no decision is written | `PW-RT-06-D` | Author principal; decision count snapshot | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-06 | `/offers/:offerId/compare/:baseId/:candidateId` | Reviewer | F | Comparison failure names action and blocks decisions until retry succeeds | `PW-RT-06-F` | One-shot comparison 503 | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-07 | `/offers/:offerId/governance` | Reviewer, Approver | S | Gate results, acknowledgements, eligibility, and exact approval evidence render | `PW-RT-07-S` | Gate attempt with blocker pass and warning | `approver-governance-export.spec.ts` | PLANNED/UNCOVERED |
| RT-07 | `/offers/:offerId/governance` | Reviewer, Approver | L | Running gate attempt and pending approval status survive reload | `PW-RT-07-L` | Pausable gate worker | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-07 | `/offers/:offerId/governance` | Reviewer | E | GATES_PENDING revision with no completed attempt shows required next action | `PW-RT-07-E` | Newly promoted revision | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-07 | `/offers/:offerId/governance` | Wrong/ineligible role | D | Wrong role or same author/promoter is denied with zero decision mutation | `PW-RT-07-D` | Admin-only and multi-role ineligible principals | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-07 | `/offers/:offerId/governance` | Reviewer, Approver | F | Gate/approval failure shows typed recovery and never advances state | `PW-RT-07-F` | Gate evaluator error and approval conflict | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-08 | `/offers/:offerId/exports` | Approver | S | Attempts/assets/downloads/checksums and same-revision completion render | `PW-RT-08-S` | Completed deterministic export | `approver-governance-export.spec.ts` | PLANNED/UNCOVERED |
| RT-08 | `/offers/:offerId/exports` | Approver | L | Running export displays persisted per-asset status and disables duplicate start | `PW-RT-08-L` | Pausable renderer after DOCX | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-08 | `/offers/:offerId/exports` | Approver | E | Approved revision with no attempts shows required deliverables and start action | `PW-RT-08-E` | Approved unexported revision | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-08 | `/offers/:offerId/exports` | Wrong role/ineligible state | D | Wrong role or invalid state cannot start/download; no attempt is created | `PW-RT-08-D` | Reviewer principal and ungated offer | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-08 | `/offers/:offerId/exports` | Approver | F | Partial renderer/storage failure retains real successes, no placeholder, valid retry | `PW-RT-08-F` | Fail XLSX after DOCX storage | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-09 | `/offers/:offerId/trace` | Authorized | S | Chronological full lineage and manifest verification render | `PW-RT-09-S` | Completed offer with failed/retried branches | `traceability-audit.spec.ts` | PLANNED/UNCOVERED |
| RT-09 | `/offers/:offerId/trace` | Authorized | L | Delayed trace load shows progress and no partial misleading lineage | `PW-RT-09-L` | Delay trace response | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-09 | `/offers/:offerId/trace` | Authorized | E | New offer shows pinned creation evidence and truthful absence of later stages | `PW-RT-09-E` | Newly created DRAFT offer | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-09 | `/offers/:offerId/trace` | Unauthorized | D | Unauthorized user sees no lineage, excerpts, actor metadata, or manifest | `PW-RT-09-D` | User outside offer scope | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-09 | `/offers/:offerId/trace` | Authorized | F | Trace failure preserves shell and offers retry without fabricated nodes | `PW-RT-09-F` | One-shot trace 503 | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-10 | `/admin/streams` | Admin | S | Stream/version status and create/successor/retire actions render | `PW-RT-10-S` | Draft, published, and retired versions | `admin-stream-roles.spec.ts` | PLANNED/UNCOVERED |
| RT-10 | `/admin/streams` | Admin | L | Delayed catalog shows accessible progress and disabled mutations | `PW-RT-10-L` | Delay admin stream list | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-10 | `/admin/streams` | Admin | E | No stream definitions shows truthful setup action | `PW-RT-10-E` | Empty definition database | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-10 | `/admin/streams` | Wrong role | D | Non-Admin cannot read configuration or execute admin commands | `PW-RT-10-D` | Author-only principal | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-10 | `/admin/streams` | Admin | F | Catalog failure shows recovery and no fabricated stream configuration | `PW-RT-10-F` | One-shot admin list 503 | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-11 | `/admin/streams/:streamKey/versions/:streamVersionId` | Admin | S | Full draft editor or immutable published detail renders exact definitions/hash | `PW-RT-11-S` | Complete draft and published v1 | `admin-stream-roles.spec.ts` | PLANNED/UNCOVERED |
| RT-11 | `/admin/streams/:streamKey/versions/:streamVersionId` | Admin | L | Delayed detail load preserves stable editor frame and disables save/publish | `PW-RT-11-L` | Delay version detail | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-11 | `/admin/streams/:streamKey/versions/:streamVersionId` | Admin | E | New draft shows every empty required definition section and validation guidance | `PW-RT-11-E` | Blank draft version | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-11 | `/admin/streams/:streamKey/versions/:streamVersionId` | Wrong role | D | Non-Admin cannot read or mutate version details | `PW-RT-11-D` | Reviewer-only principal | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-11 | `/admin/streams/:streamKey/versions/:streamVersionId` | Admin | F | Save/publish failure retains edits, lists violations, and reports no success | `PW-RT-11-F` | Multi-error 422 and one-shot 503 | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-12 | `/admin/users` | Admin | S | User list and role assignment summaries render from authoritative data | `PW-RT-12-S` | Four principals plus one multi-role principal | `admin-stream-roles.spec.ts` | PLANNED/UNCOVERED |
| RT-12 | `/admin/users` | Admin | L | Delayed paged list shows accessible progress | `PW-RT-12-L` | Delay user list | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-12 | `/admin/users` | Admin | E | Empty filter result is distinguished from load failure | `PW-RT-12-E` | Search guaranteed no match | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-12 | `/admin/users` | Wrong role | D | Non-Admin sees no identities or assignments | `PW-RT-12-D` | Author-only principal | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-12 | `/admin/users` | Admin | F | Query failure exposes retry without fabricated accounts | `PW-RT-12-F` | One-shot user list 503 | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-13 | `/offers` | Authenticated | S | Offer list shows reference, pinned stream version, active revision, state, and valid resume action | `PW-RT-13-S` | Offers across draft, review, approved, and complete states | `author-offer-generation.spec.ts` | PLANNED/UNCOVERED |
| RT-13 | `/offers` | Authenticated | L | Delayed cursor page shows accessible progress and prevents duplicate navigation | `PW-RT-13-L` | Delay `listOffers` | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-13 | `/offers` | Authenticated | E | No visible offers shows truthful empty state and role-appropriate create action | `PW-RT-13-E` | Actor with no visible offers | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-13 | `/offers` | Unauthorized | D | Unauthenticated or out-of-scope user sees no offer metadata | `PW-RT-13-D` | Invalid principal and scoped visibility fixture | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-13 | `/offers` | Authenticated | F | Query failure preserves filters, offers retry, and renders no fabricated offer | `PW-RT-13-F` | One-shot `listOffers` 503 | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-14 | `/admin/audit` | Admin/authorized auditor | S | Filtered chronological events and complete event detail render | `PW-RT-14-S` | Correlated user/system success/rejection/failure events | `traceability-audit.spec.ts` | PLANNED/UNCOVERED |
| RT-14 | `/admin/audit` | Admin/authorized auditor | L | Delayed cursor page shows accessible progress and preserves filters | `PW-RT-14-L` | Delay audit query | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-14 | `/admin/audit` | Admin/authorized auditor | E | Empty filtered result states no match and preserves query controls | `PW-RT-14-E` | Impossible correlation filter | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-14 | `/admin/audit` | Wrong role | D | Unauthorized user cannot read actor, reason, or correlation evidence | `PW-RT-14-D` | Author-only principal | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-14 | `/admin/audit` | Admin/authorized auditor | F | Query failure shows retry without replacing results with fixture events | `PW-RT-14-F` | One-shot audit query 503 | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-15 | `/error` | Any | S | Correlation-aware unrecoverable error names failed bootstrap/navigation and safe recovery | `PW-RT-15-S` | Navigate with typed router error state | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-15 | `/error` | Any | L | Recovery probe shows labeled progress and disables repeated action | `PW-RT-15-L` | Delay health/session recovery probe | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-15 | `/error` | Any | E | Direct navigation without error state renders neutral recovery, not fabricated details | `PW-RT-15-E` | Clean browser context at `/error` | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-15 | `/error` | Unauthorized | D | Authentication failure exposes no protected error payload or prior-route content | `PW-RT-15-D` | Invalid principal and protected referrer | `route-states.spec.ts` | PLANNED/UNCOVERED |
| RT-15 | `/error` | Any | F | Failed recovery remains on truthful error state and never loops or reports success | `PW-RT-15-F` | Repeated session/bootstrap 503 | `route-states.spec.ts` | PLANNED/UNCOVERED |

## Route Compatibility And Retirement

The current pre-feature Angular route tree is broader than the approved release surface. These
checks prevent a hidden second workflow or fabricated demo page from remaining active.

| Current route(s) | Release disposition | Planned test ID | Assertion | Status |
|------------------|---------------------|-----------------|-----------|--------|
| `/` | Redirect to `/streams` | `PW-RT-COMPAT-001` | One redirect, canonical shell, no duplicate network calls | PLANNED/UNCOVERED |
| `/admin` | Redirect to `/admin/streams` after role guard | `PW-RT-COMPAT-002` | Admin arrives at streams; wrong role is denied first | PLANNED/UNCOVERED |
| Wildcard | Redirect to `/streams` | `PW-RT-COMPAT-003` | Unknown path never renders blank shell or loop | PLANNED/UNCOVERED |
| `/stream/:key`, `/runs/:id` | Replaced by `/streams` and `/offers/**` | `PW-RT-RETIRE-001` | Legacy components are absent and no legacy API call occurs | PLANNED/UNCOVERED |
| `/document-viewer/:id` | Removed; source and citation evidence is contextual | `PW-RT-RETIRE-002` | No fabricated document viewer remains | PLANNED/UNCOVERED |
| `/admin/dashboard`, `/admin/analytics`, `/admin/domains` | Removed from feature release | `PW-RT-RETIRE-003` | No release navigation or active component remains | PLANNED/UNCOVERED |
| `/admin/feedback`, `/admin/training` | Replaced by offer-specific feedback/revision flow | `PW-RT-RETIRE-004` | No global auto-learning workflow remains | PLANNED/UNCOVERED |
| `/admin/blueprints`, `/admin/blueprints/:id`, `/admin/graph` | Removed from active architecture | `PW-RT-RETIRE-005` | No blueprint/graph product route or API request remains | PLANNED/UNCOVERED |
| `/admin/flows`, `/admin/flows/stream/:key`, `/admin/flows/run/:id` | Replaced by real offer trace | `PW-RT-RETIRE-006` | Only persisted `/offers/:offerId/trace` evidence is navigable | PLANNED/UNCOVERED |
| `/admin/flows/architecture`, `/admin/flows/pipeline`, `/admin/flows/training` | Removed demo routes | `PW-RT-RETIRE-007` | No fabricated flow visualization is rendered | PLANNED/UNCOVERED |
| `/admin/document-config` | Versioned templates move into stream-version configuration | `PW-RT-RETIRE-008` | Standalone mutable config route is absent | PLANNED/UNCOVERED |
| `/admin/users/:id` | Role editing is consolidated into `/admin/users` | `PW-RT-RETIRE-009` | Old detail component is absent; role operations use canonical page | PLANNED/UNCOVERED |
| All `frontend-crafted` routes and Playwright project | Second frontend runtime is retired | `PW-RT-RETIRE-010` | No crafted server, navigation, build target, or duplicate test execution remains | PLANNED/UNCOVERED |

## Public API Operation Matrix

The server base is `/api/v1`. Every operation has a success (`S`) and a negative/empty/failure
(`N`) obligation. Success verifies status, content type, schema, identifiers, authorization scope,
and durable state. Negative command tests verify a typed problem, zero prohibited mutation, and a
correlated audit event. Every mutation also exercises required `Idempotency-Key`: same key and same
payload returns the original result; same key with a different payload returns `409` without a
second mutation. Long-running commands must return `202`, `Location`, correlation identity, and a
persisted attempt before worker execution.

| API ID | Method and path | `operationId` | Actor | Success/empty assertion | Negative/failure assertion | Planned test IDs | Deterministic setup/fault | Requirement/scenario mapping | Status |
|--------|-----------------|---------------|-------|-------------------------|----------------------------|------------------|---------------------------|------------------------------|--------|
| API-001 | `GET /api/v1/session` | `getSession` | Any authenticated | `200` exact actor, effective roles, scopes | `401` for missing/invalid principal; no stale session body | `PW-API-getSession-S`, `PW-API-getSession-N` | Each actor token plus invalid token | FR-058, US6-AS6 | PLANNED/UNCOVERED |
| API-002 | `GET /api/v1/streams` | `listStreams` | Authenticated | `200` published/selectable versions only; valid empty list | `401`; retired/draft definitions never leak | `PW-API-listStreams-S`, `PW-API-listStreams-N` | Published, draft, retired versions | FR-001, FR-007, FR-008, US6-AS5 | PLANNED/UNCOVERED |
| API-003 | `GET /api/v1/streams/{streamKey}/versions/{versionNumber}` | `getStreamVersion` | Authenticated | `200` immutable version with definitions and hash | `404` unknown/invisible; `401`; no draft leakage | `PW-API-getStreamVersion-S`, `PW-API-getStreamVersion-N` | Published first-stream v1 plus draft v2 | FR-002, FR-004, FR-008, US1-AS1 | PLANNED/UNCOVERED |
| API-004 | `POST /api/v1/admin/streams` | `createStreamDraft` | Admin | `201` draft stream identity and audit evidence | `403` wrong role; `422` invalid key; no stream row | `PW-API-createStreamDraft-S`, `PW-API-createStreamDraft-N` | Admin/Author; invalid and duplicate keys | FR-002, FR-058, FR-061 | PLANNED/UNCOVERED |
| API-005 | `POST /api/v1/admin/streams/{streamKey}/versions` | `createStreamVersionDraft` | Admin | `201` linked draft version under stream | `403`, `404`, `409` version conflict; no duplicate | `PW-API-createStreamVersionDraft-S`, `PW-API-createStreamVersionDraft-N` | Existing stream and deterministic version sequence | FR-002, FR-005, US6-AS3 | PLANNED/UNCOVERED |
| API-006 | `PUT /api/v1/admin/stream-versions/{streamVersionId}` | `updateStreamVersionDraft` | Admin | `200` complete validated draft projection | `403`; published target `409`; multi-field `422`; hash unchanged | `PW-API-updateStreamVersionDraft-S`, `PW-API-updateStreamVersionDraft-N` | Draft and published versions | FR-002, FR-003, FR-004, US6-AS1 | PLANNED/UNCOVERED |
| API-007 | `POST /api/v1/admin/stream-versions/{streamVersionId}/publish` | `publishStreamVersion` | Admin | `200` immutable PUBLISHED version/hash/selectability | `403`; incomplete draft `422` lists every violation; no publication | `PW-API-publishStreamVersion-S`, `PW-API-publishStreamVersion-N` | Valid draft and multi-error draft | FR-003, FR-004, US6-AS1, US6-AS2 | PLANNED/UNCOVERED |
| API-008 | `POST /api/v1/admin/stream-versions/{streamVersionId}/retire` | `retireStreamVersion` | Admin | `200` retirement evidence; existing offers readable | `403`; already retired/invalid state `409`; no extra decision | `PW-API-retireStreamVersion-S`, `PW-API-retireStreamVersion-N` | Published v1 with pinned offer | FR-007, US6-AS5 | PLANNED/UNCOVERED |
| API-009 | `GET /api/v1/admin/users` | `listUsers` | Admin | `200` exact user identities and active status; empty collection valid | `403` wrong role; no identity data | `PW-API-listUsers-S`, `PW-API-listUsers-N` | Four actors and an empty seeded tenant | FR-058, US6-AS6 | PLANNED/UNCOVERED |
| API-010 | `GET /api/v1/admin/role-assignments` | `listRoleAssignments` | Admin | `200` effective/revoked/scoped assignments; valid empty result | `403`; no role evidence leaks | `PW-API-listRoleAssignments-S`, `PW-API-listRoleAssignments-N` | Active, expired, revoked assignments | FR-058, FR-062 | PLANNED/UNCOVERED |
| API-011 | `POST /api/v1/admin/role-assignments` | `createRoleAssignment` | Admin | `201` reasoned effective assignment and audit event | `403`; invalid/duplicate assignment `409/422`; no grant | `PW-API-createRoleAssignment-S`, `PW-API-createRoleAssignment-N` | Unassigned user; duplicate and invalid scope | FR-058, FR-061 | PLANNED/UNCOVERED |
| API-012 | `POST /api/v1/admin/role-assignments/{roleAssignmentId}/revoke` | `revokeRoleAssignment` | Admin | `200` append-only revocation with actor/reason/time | `403`; missing/already revoked `404/409`; assignment unchanged | `PW-API-revokeRoleAssignment-S`, `PW-API-revokeRoleAssignment-N` | Active and revoked assignments | FR-058, FR-061, FR-063 | PLANNED/UNCOVERED |
| API-013 | `GET /api/v1/offers` | `listOffers` | Authenticated | `200` scoped state-filtered offers with pinned version/state; valid empty collection | `401/403`; no out-of-scope offer metadata | `PW-API-listOffers-S`, `PW-API-listOffers-N` | Actor-owned/shared/hidden offers and state filter | FR-001, FR-006, FR-065 | PLANNED/UNCOVERED |
| API-014 | `POST /api/v1/offers` | `createOffer` | Author | `201` DRAFT offer pinned to exact published version/deliverables | `403`; draft/retired version `409/422`; zero offer rows | `PW-API-createOffer-S`, `PW-API-createOffer-N` | Published, draft, retired versions | FR-006, FR-007, FR-008, US1-AS1 | PLANNED/UNCOVERED |
| API-015 | `GET /api/v1/offers/{offerId}` | `getOffer` | Authorized | `200` exact state projection, active revision, pinned version | `403/404` without existence leak | `PW-API-getOffer-S`, `PW-API-getOffer-N` | Visible and hidden offer IDs | FR-006, FR-064, FR-065 | PLANNED/UNCOVERED |
| API-016 | `GET /api/v1/offers/{offerId}/source-versions` | `listSourceVersions` | Authorized | `200` all logical inputs/versions/statuses/hashes; valid empty list | `403/404`; failed source remains explicit, never fixture success | `PW-API-listSourceVersions-S`, `PW-API-listSourceVersions-N` | New offer plus versioned/failed sources | FR-010 to FR-013, US1-AS2, US1-AS7 | PLANNED/UNCOVERED |
| API-017 | `POST /api/v1/offers/{offerId}/source-versions` | `uploadSourceVersion` | Author | `202` persisted checked version and processing status before ingestion | `403`; media/size/hash `422`; storage failure `503`; no usable source | `PW-API-uploadSourceVersion-S`, `PW-API-uploadSourceVersion-N` | Known binaries; storage and extractor faults | FR-010 to FR-013, US1-AS7 | PLANNED/UNCOVERED |
| API-018 | `GET /api/v1/source-versions/{sourceVersionId}` | `getSourceVersion` | Authorized | `200` exact immutable version/status/hash/location metadata | `403/404`; historical metadata remains after replacement | `PW-API-getSourceVersion-S`, `PW-API-getSourceVersion-N` | Source v1 replaced by v2 | FR-010, FR-011, FR-023 | PLANNED/UNCOVERED |
| API-019 | `GET /api/v1/source-versions/{sourceVersionId}/content` | `downloadSourceVersion` | Authorized | `200` bytes/content type/length whose SHA-256 matches record | `403/404`; object-store `503` is typed and never fabricated | `PW-API-downloadSourceVersion-S`, `PW-API-downloadSourceVersion-N` | Known bytes plus object-read fault | FR-023 to FR-025, US1-AS5 | PLANNED/UNCOVERED |
| API-020 | `GET /api/v1/offers/{offerId}/generation-attempts` | `listGenerationAttempts` | Authorized | `200` ordered immutable attempts with full status/mode; valid empty | `403/404`; failed attempts remain visible | `PW-API-listGenerationAttempts-S`, `PW-API-listGenerationAttempts-N` | LIVE/REPLAY success/failure history | FR-017, FR-020, FR-064, US4-AS2 | PLANNED/UNCOVERED |
| API-021 | `POST /api/v1/offers/{offerId}/generation-attempts` | `createGenerationAttempt` | Author/Reviewer | `202` attempt persisted before explicit LIVE/REPLAY execution | `403`; missing mode/source/package `422`; no adapter crossover/revision | `PW-API-createGenerationAttempt-S`, `PW-API-createGenerationAttempt-N` | Worker barrier and adapter call counters | FR-012, FR-014 to FR-020, US1-AS3, US5-AS1 | PLANNED/UNCOVERED |
| API-022 | `GET /api/v1/generation-attempts/{attemptId}` | `getGenerationAttempt` | Authorized | `200` complete immutable provenance for running/success/failure | `403/404`; no secret/raw credential fields | `PW-API-getGenerationAttempt-S`, `PW-API-getGenerationAttempt-N` | Paused, successful, and failed attempts | FR-017, FR-019, FR-064, US5-AS2, US5-AS3 | PLANNED/UNCOVERED |
| API-023 | `GET /api/v1/offers/{offerId}/revisions` | `listRevisions` | Authorized | `200` chronological lineage with exactly one active revision; valid empty | `403/404`; history remains after promotion/rejection | `PW-API-listRevisions-S`, `PW-API-listRevisions-N` | Generated/manual/rejected/stale lineage | FR-018, FR-029, FR-030, FR-038, US4-AS3 | PLANNED/UNCOVERED |
| API-024 | `GET /api/v1/revisions/{revisionId}` | `getRevision` | Authorized | `200` immutable normalized content, units, structured citations, support | `403/404`; unavailable object does not rewrite evidence | `PW-API-getRevision-S`, `PW-API-getRevision-N` | Mixed support/citation revision | FR-022 to FR-030, US1-AS4 to US1-AS6 | PLANNED/UNCOVERED |
| API-025 | `POST /api/v1/revisions/{revisionId}/manual-revisions` | `createManualRevision` | Author | `201` immutable child with actor, reason, parent, citation deltas | `403`; blank reason/invalid citation `422`; base unchanged | `PW-API-createManualRevision-S`, `PW-API-createManualRevision-N` | Active base plus invalid citation edit | FR-018, FR-029, FR-030, US1-AS9 | PLANNED/UNCOVERED |
| API-026 | `GET /api/v1/revisions/{revisionId}/feedback` | `listFeedback` | Authorized | `200` immutable targeted feedback history; valid empty | `403/404`; feedback on other revisions excluded | `PW-API-listFeedback-S`, `PW-API-listFeedback-N` | Revision with targeted/general feedback | FR-031, FR-032, US2-AS1 | PLANNED/UNCOVERED |
| API-027 | `POST /api/v1/revisions/{revisionId}/feedback` | `createFeedback` | Reviewer | `201` target/category/severity/change/outcome/actor/time | `403`; invalid target/blank fields `422`; no feedback row | `PW-API-createFeedback-S`, `PW-API-createFeedback-N` | Stable content-unit keys and wrong-role actor | FR-031, FR-032, US2-AS1 | PLANNED/UNCOVERED |
| API-028 | `GET /api/v1/revision-comparisons` | `getRevisionComparison` | Reviewer | `200` base/candidate content/citation/support/gate deltas; empty delta valid | `403`; cross-offer pair `422/404`; no decision side effect | `PW-API-getRevisionComparison-S`, `PW-API-getRevisionComparison-N` | Four-delta and identical candidates | FR-036, US2-AS4 | PLANNED/UNCOVERED |
| API-029 | `POST /api/v1/revisions/{revisionId}/decisions` | `decideRevision` | Reviewer | `201` reasoned promotion/rejection and active revision invariant | `403`; stale/expected-active conflict `409`; no active swap | `PW-API-decideRevision-S`, `PW-API-decideRevision-N` | Promotable, rejectable, stale candidates | FR-035 to FR-041, US2-AS5 to US2-AS7 | PLANNED/UNCOVERED |
| API-030 | `GET /api/v1/revisions/{revisionId}/gate-evaluations` | `listGateEvaluations` | Authorized | `200` immutable revision-specific attempts/results; valid empty | `403/404`; results from other revision excluded | `PW-API-listGateEvaluations-S`, `PW-API-listGateEvaluations-N` | New and evaluated promoted revisions | FR-042, FR-043, US3-AS1 | PLANNED/UNCOVERED |
| API-031 | `POST /api/v1/revisions/{revisionId}/gate-evaluations` | `createGateEvaluation` | Reviewer | `202` persisted attempt pinned to revision/stream/gates | `403`; non-active/invalid state `409`; no attempt | `PW-API-createGateEvaluation-S`, `PW-API-createGateEvaluation-N` | Promoted vs candidate revision | FR-042 to FR-044, FR-046, US3-AS1 | PLANNED/UNCOVERED |
| API-032 | `GET /api/v1/gate-evaluation-attempts/{gateEvaluationAttemptId}` | `getGateEvaluationAttempt` | Authorized | `200` pending/running/terminal attempt with complete results | `403/404`; evaluator error remains ERROR, not pass | `PW-API-getGateEvaluationAttempt-S`, `PW-API-getGateEvaluationAttempt-N` | Paused and errored gate workers | FR-042 to FR-044, FR-064 | PLANNED/UNCOVERED |
| API-033 | `POST /api/v1/gate-results/{gateResultId}/acknowledgements` | `acknowledgeAdvisoryGate` | Reviewer/Approver | `201` reasoned warning acknowledgement and eligibility update | `403`; blocking result/blank reason `422`; no acknowledgement | `PW-API-acknowledgeAdvisoryGate-S`, `PW-API-acknowledgeAdvisoryGate-N` | Advisory vs blocking gate results | FR-043, FR-045, US3-AS3 | PLANNED/UNCOVERED |
| API-034 | `GET /api/v1/revisions/{revisionId}/approval-decisions` | `listApprovalDecisions` | Authorized | `200` immutable decisions on exact revision; valid empty | `403/404`; predecessor approvals excluded from successor eligibility | `PW-API-listApprovalDecisions-S`, `PW-API-listApprovalDecisions-N` | Approved base and unapproved successor | FR-047, FR-050, US3-AS10 | PLANNED/UNCOVERED |
| API-035 | `POST /api/v1/revisions/{revisionId}/approval-decisions` | `createApprovalDecision` | Approver | `201` immutable approve/reject with actor/time/reason | `403` wrong/ineligible actor; gate/state `409`; zero decision | `PW-API-createApprovalDecision-S`, `PW-API-createApprovalDecision-N` | Independent and author/promoter Approvers | FR-044 to FR-050, US3-AS2 to US3-AS5 | PLANNED/UNCOVERED |
| API-036 | `GET /api/v1/revisions/{revisionId}/export-attempts` | `listExportAttempts` | Authorized | `200` ordered attempts/assets/status/checksum/failure; valid empty | `403/404`; superseded package not marked current | `PW-API-listExportAttempts-S`, `PW-API-listExportAttempts-N` | Success, partial failure, retry, supersession | FR-051, FR-054, FR-057 | PLANNED/UNCOVERED |
| API-037 | `POST /api/v1/revisions/{revisionId}/export-attempts` | `createExportAttempt` | Approver | `202` persisted attempt for approved revision/pinned deliverables | `403`; missing gates/approval `409`; no attempt/fabricated asset | `PW-API-createExportAttempt-S`, `PW-API-createExportAttempt-N` | Approved and ungated revisions | FR-051 to FR-055, US3-AS6, US3-AS8 | PLANNED/UNCOVERED |
| API-038 | `GET /api/v1/export-attempts/{exportAttemptId}` | `getExportAttempt` | Authorized | `200` per-asset running/success/failure and same-revision evidence | `403/404`; renderer/storage failure stays explicit | `PW-API-getExportAttempt-S`, `PW-API-getExportAttempt-N` | Paused and partial export attempts | FR-053 to FR-055, FR-064, US3-AS8, US3-AS9 | PLANNED/UNCOVERED |
| API-039 | `GET /api/v1/export-assets/{exportAssetId}/content` | `downloadExportAsset` | Authorized | `200` DOCX/XLSX/JSON bytes and headers whose SHA-256 verifies | `403/404`; failed/unavailable asset returns typed failure, no placeholder | `PW-API-downloadExportAsset-S`, `PW-API-downloadExportAsset-N` | Known assets plus object-read fault | FR-051, FR-053, FR-056, US3-AS7 | PLANNED/UNCOVERED |
| API-040 | `GET /api/v1/offers/{offerId}/trace` | `getOfferTrace` | Authorized | `200` complete chronological ledger and manifest lineage; minimal offer valid | `403/404`; missing retained binary remains evidenced, not erased | `PW-API-getOfferTrace-S`, `PW-API-getOfferTrace-N` | New and completed offers; object fault | FR-029, FR-030, FR-056, US4-AS1 to US4-AS4 | PLANNED/UNCOVERED |
| API-041 | `GET /api/v1/audit-events` | `listAuditEvents` | Admin/authorized auditor | `200` cursor/filter results with complete actor/process/correlation evidence; empty valid | `403`; immutable evidence not mutable/deletable through public API | `PW-API-listAuditEvents-S`, `PW-API-listAuditEvents-N` | Correlated success/rejection/failure events | FR-059, FR-061 to FR-063, US4-AS5, US4-AS6 | PLANNED/UNCOVERED |
| API-042 | `GET /api/v1/admin/streams` | `listAdminStreamVersions` | Admin | `200` draft/published/retired definitions with status filter; empty valid | `403` wrong role; unpublished definitions never leak outside Admin scope | `PW-API-listAdminStreamVersions-S`, `PW-API-listAdminStreamVersions-N` | Mixed-status definitions and Admin/Author actors | FR-002 to FR-007, FR-058, US6-AS1 to US6-AS5 | PLANNED/UNCOVERED |

## Governed Lifecycle Transition Matrix

Every transition has a success (`S`) and rejection/failure (`F`) obligation. For system actions,
Playwright starts the command through a user-visible workflow, controls the deterministic worker,
then verifies the persisted terminal evidence through the browser and request fixture.

| Transition | Current state | Action and role | Success next state / evidence | Failure invariant | Planned test IDs | Setup/fault | Owner | Status |
|------------|---------------|-----------------|-------------------------------|-------------------|------------------|-------------|-------|--------|
| TR-01 | DRAFT | Submit required sources; Author | SOURCES_PROCESSING plus source command | Missing inputs listed; no invalid transition | `PW-TR-01-S`, `PW-TR-01-F` | Complete vs missing input set | `author-offer-generation.spec.ts` | PLANNED/UNCOVERED |
| TR-02 | SOURCES_PROCESSING | Complete ingestion; System | READY_TO_GENERATE plus processing outcomes | Failed source named; state not ready | `PW-TR-02-S`, `PW-TR-02-F` | Worker success vs extractor failure | `author-offer-generation.spec.ts` | PLANNED/UNCOVERED |
| TR-03 | READY_TO_GENERATE | Start generation; Author | GENERATING plus persisted attempt | Invalid/missing mode or source blocks; failed attempt retained where execution began | `PW-TR-03-S`, `PW-TR-03-F` | Paused worker; mode/source validation | `execution-modes.spec.ts` | PLANNED/UNCOVERED |
| TR-04 | GENERATING | Complete revision; System | IN_REVIEW plus immutable revision | Terminal failed attempt creates no revision | `PW-TR-04-S`, `PW-TR-04-F` | Replay success vs invalid output | `execution-modes.spec.ts` | PLANNED/UNCOVERED |
| TR-05 | IN_REVIEW | Submit feedback/regenerate; Reviewer | GENERATING plus feedback-linked attempt | Feedback remains attached to failed attempt; base unchanged | `PW-TR-05-S`, `PW-TR-05-F` | Valid feedback vs adapter failure | `reviewer-feedback-loop.spec.ts` | PLANNED/UNCOVERED |
| TR-06 | IN_REVIEW | Promote candidate; Reviewer | GATES_PENDING plus reasoned decision | Stale/rejected candidate blocked; no active swap | `PW-TR-06-S`, `PW-TR-06-F` | Promotable vs stale candidate | `reviewer-feedback-loop.spec.ts` | PLANNED/UNCOVERED |
| TR-07 | GATES_PENDING | Complete gates; System/Reviewer | AWAITING_APPROVAL when blockers pass and warnings acknowledged | Blocking/error results retain ineligible state and reasons | `PW-TR-07-S`, `PW-TR-07-F` | Pass/warning vs blocking failure | `approver-governance-export.spec.ts` | PLANNED/UNCOVERED |
| TR-08 | AWAITING_APPROVAL | Approve revision; Approver | APPROVED plus immutable approval | Ineligible actor/role rejected; zero decision/state mutation | `PW-TR-08-S`, `PW-TR-08-F` | Independent vs author/promoter Approver | `approver-governance-export.spec.ts` | PLANNED/UNCOVERED |
| TR-09 | AWAITING_APPROVAL | Reject revision; Approver | CHANGES_REQUESTED plus reasoned rejection | Missing reason rejected without state change | `PW-TR-09-S`, `PW-TR-09-F` | Valid vs blank reason | `approver-governance-export.spec.ts` | PLANNED/UNCOVERED |
| TR-10 | APPROVED | Start required exports; Approver/System | EXPORTING plus persisted export attempt/assets | Invalid approval or actor creates no attempt | `PW-TR-10-S`, `PW-TR-10-F` | Approved vs approval invalidated fixture | `approver-governance-export.spec.ts` | PLANNED/UNCOVERED |
| TR-11 | EXPORTING | Complete all deliverables; System | COMPLETE plus verified DOCX/XLSX/manifest | Partial failure stays incomplete; real successes retained | `PW-TR-11-S`, `PW-TR-11-F` | Renderer success vs fail XLSX after DOCX | `approver-governance-export.spec.ts` | PLANNED/UNCOVERED |
| TR-12 | Any nonterminal | Retry failed operation; initiating role | New attempt in prior operation state | Same idempotency key returns original; no duplicate | `PW-TR-12-S`, `PW-TR-12-F` | New vs repeated idempotency key | `public-api.spec.ts` | PLANNED/UNCOVERED |
| TR-13 | APPROVED or COMPLETE | Promote newer revision; Reviewer | GATES_PENDING; old evidence historical | Old approval/export never authorizes new revision | `PW-TR-13-S`, `PW-TR-13-F` | New candidate vs stale candidate | `reviewer-feedback-loop.spec.ts` | PLANNED/UNCOVERED |

## Role-Specific Critical Journeys

| Journey ID | Actor | Browser journey | Separation/denial branch | Planned test ID | Deterministic setup | Owner | Status |
|------------|-------|-----------------|--------------------------|-----------------|---------------------|-------|--------|
| RJ-01 | Author | Select stream, create offer, upload/replace sources, generate REPLAY, inspect/correct revision | Cannot promote, approve, or export | `PW-RJ-AUTHOR-001` | Published v1 and curated source corpus | `author-offer-generation.spec.ts` | PLANNED/UNCOVERED |
| RJ-02 | Reviewer | Inspect evidence, submit feedback, regenerate, compare, promote one candidate, reject another | Cannot author source change or approve | `PW-RJ-REVIEWER-001` | Two offers with active base revisions | `reviewer-feedback-loop.spec.ts` | PLANNED/UNCOVERED |
| RJ-03 | Approver | Review gates, acknowledge advisory warnings, approve independently, export and verify files | Cannot approve own/promoted revision or bypass blockers | `PW-RJ-APPROVER-001` | Eligible and ineligible offers | `approver-governance-export.spec.ts` | PLANNED/UNCOVERED |
| RJ-04 | Admin | Define/publish/succeed/retire stream version; grant/revoke roles; inspect audit | Admin alone cannot perform governed offer decisions | `PW-RJ-ADMIN-001` | Draft/published stream and user roster | `admin-stream-roles.spec.ts` | PLANNED/UNCOVERED |
| RJ-05 | Multi-role user | Exercise Author, Reviewer, Approver capabilities on separate offers | Actor-level authorship/promotion still blocks same-revision approval | `PW-RJ-MULTIROLE-001` | Principal with all roles; independent second Approver | `admin-stream-roles.spec.ts` | PLANNED/UNCOVERED |
| RJ-06 | Unauthorized/wrong role | Direct navigation and protected command probes across every protected route | Zero business mutation and one correlated rejection audit per command | `PW-RJ-DENIAL-001` | Role matrix, before/after snapshots | `admin-stream-roles.spec.ts` | PLANNED/UNCOVERED |
| RJ-07 | Accountable system process | User starts ingestion/generation/gates/export; system completes with initiating actor retained | Worker failure is visible and never impersonates success | `PW-RJ-SYSTEM-001` | Fixed clock/correlation and pausable workers | `traceability-audit.spec.ts` | PLANNED/UNCOVERED |

## Deterministic Harness And Fault Catalog

| Fixture/fault ID | Capability | Required behavior |
|------------------|------------|-------------------|
| `FX-ACTOR-*` | Separate Author, Reviewer, Approver, Admin, multi-role, unauthorized storage states | No test mutates a shared auth state; role and actor IDs are explicit |
| `FX-STREAM-LMR-V1` | Published first-stream definition | Stable IDs/hashes; four required deliverables; blocking and advisory gates |
| `FX-SOURCE-DOCX`, `FX-SOURCE-XLSX` | Curated Windows-safe source binaries | Known bytes, SHA-256, extracted locations, chunks, citations |
| `FX-REPLAY-V1` | Versioned replay package and retrieval snapshot | Stable normalized output, trace IDs, usage fixture, unsupported unit |
| `FX-LIVE-STUB` | Credential-free deterministic provider stub | Records requested provider/model/usage; never invokes replay |
| `FAULT-LIVE-TIMEOUT`, `FAULT-LIVE-INVALID` | Live provider failures | Persist failure; zero replay calls; zero revisions |
| `FAULT-REPLAY-MISSING`, `FAULT-REPLAY-HASH` | Replay failures | Persist failure; zero live calls; zero revisions |
| `FAULT-INGEST` | Extract/chunk/embed failure | Source version remains failed and recoverable |
| `FAULT-GATE` | Gate evaluator error/blocking result | Approval/export remain impossible |
| `FAULT-RENDER-DOCX`, `FAULT-RENDER-XLSX`, `FAULT-STORAGE` | Export partial failures | No placeholder; successful assets retained; offer incomplete |
| `FAULT-HTTP-ONCE` | One-shot typed 409/422/403/503 response | Local page failure state and valid retry without double command |
| `FX-CLOCK` | Injected UTC clock | Stable timestamps and chronology across browser/API assertions |
| `FX-WORKER-BARRIER` | Pause/resume each long-running worker | Observable PENDING/RUNNING state and reload/resume proof |
| `FX-CLEAN-DB` | Worker-scoped PostgreSQL/MinIO namespace | Parallel isolation and no order dependency |

## Suite Ownership

| Planned spec | Primary evidence |
|--------------|------------------|
| `author-offer-generation.spec.ts` | Stream selection, offer creation, sources, replay draft, citations, manual revision |
| `reviewer-feedback-loop.spec.ts` | Feedback, regeneration, comparison, promote/reject/stale candidates |
| `approver-governance-export.spec.ts` | Gates, warnings, separation, approval, deterministic/partial/retried export |
| `admin-stream-roles.spec.ts` | Stream versions, roles, route/command denial, retired frontend capabilities |
| `traceability-audit.spec.ts` | Revision ledger, manifest, audit, immutable evidence, system attribution |
| `execution-modes.spec.ts` | Explicit LIVE/REPLAY, adapter isolation, determinism, truthful failure |
| `route-states.spec.ts` | Success/loading/empty/denial/failure page-state obligations |
| `public-api.spec.ts` | Every public operation, idempotency, typed problems, authorization, no-mutation proof |
| `coverage-manifest.spec.ts` | Static route/OpenAPI/spec/transition/test-ID parity before browser execution |

## Existing Suite Disposition

The current suite has 15 authored smoke tests: 8 API, 4 canonical-frontend, and 3 crafted-frontend.
The configuration runs every spec in both frontend projects because it has no project-specific
`testMatch`, scheduling 30 executions and duplicating API mutations. None carries a stable evidence
ID or proves the feature 003 outcomes, so none counts as covered.

| Current artifact | Current count | Required disposition | Coverage credit now |
|------------------|--------------:|----------------------|--------------------:|
| `api-smoke.spec.ts` | 8 | Replace generic status/fixture assertions with the 42-operation, 84-branch API matrix | 0 |
| `frontend-vibe-smoke.spec.ts` | 4 | Replace generic selectors with role-based route/journey evidence | 0 |
| `frontend-crafted-smoke.spec.ts` | 3 | Delete with the retired frontend and project | 0 |
| `playwright.config.ts` projects | 2 | Use one canonical Chromium browser project plus a non-browser API project with disjoint `testMatch` | 0 |

## Release Result

| Inventory | Mapped obligations | Covered now | Release threshold | Current result |
|-----------|-------------------:|------------:|------------------:|----------------|
| Functional requirements | 68 | 0 | 68 | FAIL - planned only |
| Acceptance scenarios | 48 | 0 | 48 | FAIL - planned only |
| Active route states | 75 | 0 | 75 | FAIL - planned only |
| Route redirect/retirement checks | 13 | 0 | 13 | FAIL - planned only |
| Governed transition branches | 26 | 0 | 26 | FAIL - planned only |
| Role critical journeys | 7 | 0 | 7 | FAIL - planned only |
| Public API operations | 42 | 0 | 42 | FAIL - planned only |
| Public API success/negative branches | 84 | 0 | 84 | FAIL - planned only |
| **Total stable evidence IDs** | **321** | **0** | **321** | **FAIL - planned only** |

This document is a complete design mapping, not a claim that the requested Playwright coverage has
been implemented. Release remains blocked until every row is executable and passing.
