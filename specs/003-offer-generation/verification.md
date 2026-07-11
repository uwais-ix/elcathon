# Verification: Traceable Offer Generation

**Date:** 2026-07-11
**Branch:** `003-offer-generation`
**Indexed commit:** `b74c579745198beb358bf7762d15d8b70471f2fa`
**Verified state:** GitNexus-indexed, uncommitted feature working tree based on the commit above

## Release Decision

**PASS.** The canonical web application, governed offer lifecycle, immutable feedback loop,
retrieval trace, deterministic replay, final exports, and release evidence all passed. There are zero
unresolved critical or major defects under the SC-014 severity definitions in `spec.md`.

The 100 percent claim in this feature means execution of every one of the 321 mapped Playwright
acceptance evidence IDs. It does not mean 100 percent source-code coverage.

## Environment

| Component | Verified version |
|-----------|------------------|
| System | Linux 7.0.5-arch1-1-g14 x86_64 |
| Java | OpenJDK 21.0.11 |
| Node.js / npm | 26.4.0 / 12.0.0 |
| uv / Python test runtime | uv 0.11.28 / Python 3.12.13 |
| Docker / Compose | 29.6.1 / 5.3.1 |
| Playwright | 1.61.1 |
| Chromium | Chrome for Testing 149.0.7827.55, Playwright revision 1228 |
| Stateful E2E dependencies | Compose PostgreSQL with pgvector 0.8.5 and MinIO |

## Release Gates

The final command ran from repository root with isolated web ports:

```bash
E2E_API_PORT=8085 E2E_RENDERER_PORT=8095 E2E_FRONTEND_PORT=4215 npm run verify
```

| Gate | Result | Exact evidence |
|------|--------|----------------|
| Angular lint | PASS | ESLint completed with zero warnings or errors |
| Spring tests and package | PASS | 30/30 tests; Maven verify and JaCoCo check |
| Spring source coverage | PASS | 81.47% lines (2115/2596), 64.21% branches (531/827); floors 80%/60% |
| Renderer tests | PASS | 16/16 tests |
| Renderer source coverage | PASS | 96.86% lines, 84.21% branches; floors 90%/80% |
| Angular tests | PASS | 8/8 tests |
| Angular source coverage | PASS | 15.19% statements, 15.89% branches, 6.52% functions, 13.84% lines; floors 15%/15%/6%/13% |
| Public/docgen contracts | PASS | 2/2 owner copies match; four OpenAPI files valid; generated client clean |
| Production build | PASS | API client and canonical Angular application built |
| Compose | PASS | Native/full configuration valid; PostgreSQL and MinIO healthy |
| Playwright | PASS | 90/90 tests, 0 unexpected, 0 skipped, 0 flaky, 1 worker, 108221.704 ms |
| Executed evidence | PASS | `ids=321 executed-owners=321` |

## Evidence Coverage

| Inventory | Passing |
|-----------|--------:|
| Functional requirements | 68/68 |
| Acceptance scenarios | 48/48 |
| Route states | 75/75 |
| Retired compatibility checks | 13/13 |
| Public API success/negative branches | 84/84 |
| Transition success/failure branches | 26/26 |
| Role journeys | 7/7 |
| Total Playwright evidence IDs | 321/321 |

The execution-mode evidence includes 100 deterministic replay attempts with identical normalized
output/evidence hashes and distinct immutable snapshot IDs. A distinct-key concurrency probe returns
one `202` and one `409` before a duplicate attempt or revision exists; a same-key probe returns two
`202` responses carrying the same persisted attempt. It also includes 100 injected LIVE timeout
failures, one invalid-output failure, no revision or replay output, and a distinct successful LIVE
retry. Invalid provider content is persisted as
`LIVE_PROVIDER_INVALID_OUTPUT`; the mode never falls back.

PostgreSQL-specific evidence uses 30 stored chunks across two offers, materializes the eligible
source/model scope, and selects the exact top 12 only from the target offer. It verifies the complete
sorted source-version list, microsecond timestamp normalization, model/search configuration, query
ordering, exclusion of a foreign-model chunk, supported historical configuration resolution, and
offer-scoped composite foreign keys across source, chunk, snapshot, item, and attempt relationships.
The database rejects both a new attempt without a snapshot and mutation of its pinned snapshot FK;
its trigger also rejects any attempt JSON projection that differs from the immutable snapshot row.
The worker consumes the pinned FK and reprojects the authoritative snapshot from the ledger.

Concurrency evidence also covers simultaneous source completion converging to
`READY_TO_GENERATE`, offer-locked lifecycle admissions, atomic asynchronous work claims, and
transaction-independent terminal recovery after persistence failures.

## Success-Criteria Timings

| Criterion | Limit | Measured | Result |
|-----------|------:|---------:|--------|
| SC-001 Author to reviewable replay | 600 s | 3.892 s | PASS |
| SC-003 feedback to comparable candidate | 90 s | 2.918 s | PASS |

## Visual QA

The real local stack was inspected at desktop `1440x1000` and mobile `390x844` viewports on both the
offer workspace and chronological trace. All four views reported zero horizontal overflow, zero
offscreen interactive controls, zero clipped interactive labels, zero console/page errors, and zero
failed requests. The completed offer also kept `Generate revision` disabled at both viewports.
Viewport screenshots confirmed that the sticky mobile header, execution controls, revision history,
retrieval details, and trace timeline do not overlap.

Post-verification health checks returned Spring `UP`, renderer `ok`, and frontend HTTP `200`.

## GitNexus Impact

Commands:

```bash
gitnexus analyze --name elcathon-003 --index-only /home/uwaisix/elcathon/.worktrees/003-offer-generation
gitnexus status
gitnexus detect-changes --scope all --repo elcathon-003
```

| Measure | Result |
|---------|-------:|
| Nodes | 3,445 |
| Edges | 7,550 |
| Clusters | 111 |
| Flows | 262 |
| Changed files / symbols | 51 / 330 |
| Affected processes | 95 |
| Risk | Critical |

The critical classification is expected because generation, source processing, contract, frontend,
and release-proof paths changed together. The contract checks, native PostgreSQL/pgvector E2E,
all-role browser journeys, failure injection, and complete evidence result mitigate this integration
risk.

## Defect Inventory

| Severity | Unresolved | Release disposition |
|----------|-----------:|---------------------|
| Critical | 0 | PASS |
| Major | 0 | PASS |

Release review fixed timestamp precision, approximate filtered retrieval, model-version mixing,
mutable snapshot-pin consumption, source/generation/revision admission races, same-key idempotency,
duplicate async worker execution, failed-transaction recovery, workspace role/base semantics,
invalid LIVE output, cross-offer relational integrity, migration of active legacy attempts, and
non-reconstructible snapshot inputs before this record was signed off.

## Residual Risks

- `OfferWorkflowService` remains a large transactional facade. It is acceptable for this first
  vertical stream, but capability extraction should follow only when transaction or release cadence
  can be separated without weakening invariants.
- `elcathon-hash-embedding-v1` is a deterministic traceable baseline, not a production semantic
  embedding model. Replacement requires a new model-scoped chunk set and a new entry in the supported
  retrieval-configuration registry; historical entries cannot be removed without a retention decision.
- Local/E2E actors are profile-only. Production deployment still requires the configured JWT issuer
  and persisted role assignments.
- LIVE behavior depends on the deployed provider endpoint and credentials. Failure remains explicit;
  there is no replay fallback.
- The read-latency p95 target has no reproducible load profile in this feature and is explicitly
  non-gating. A successor performance feature must define dataset, concurrency, warm-up, runner, and CI
  environment before enforcing it.
- Windows and WSL command paths are documented, but this release was executed only on Linux. Native
  PowerShell and WSL runtime verification remain an explicit environment limitation.
- SC-002 is a post-launch representative-user study and is not claimed by automated release evidence.

## Approved Implementation Choices

- Spring uses a small annotated controller with runtime OpenAPI operation parity rather than generated
  Spring delegate interfaces.
- Fast ledger tests use H2; the full Playwright profile supplies the required PostgreSQL/pgvector and
  MinIO integration proof rather than introducing Testcontainers in this slice.
