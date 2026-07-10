# ADR-0019: Complete Playwright Acceptance Evidence

Date: 2026-07-10
Status: Accepted

## Context

The initial Playwright decision defined 15 route and API smoke tests across two frontends.
That suite cannot prove the governed offer workflow, negative authorization behavior,
failure recovery, or complete route coverage. The product needs a precise meaning for the
requested 100 percent coverage that remains separate from source-code line coverage.

## Decision

- Playwright is the release-level browser and public-API evidence framework.
- One canonical frontend project tests every active route, role journey, user-visible state
  transition, loading/empty/error/denial state, and regression fixed in release scope.
- A separate API project maps every public operation and verifies success, validation,
  authorization, conflict, failure, and persistence behavior without duplicating UI specs.
- Every acceptance-scenario outcome and requirement obligation has a stable test identity
  in the feature evidence matrix. Release coverage is 100 percent only when every in-scope
  obligation is mapped to a passing automated test.
- Request-level setup and fault injection may create deterministic preconditions, but they
  do not replace browser interaction and visible assertions for user-facing behavior.
- Release runs allow no skipped, focused, quarantined, or unexpectedly pending tests; no
  unexpected browser console errors; and no unhandled request failures.
- Replay mode supplies deterministic AI behavior. Dedicated tests inject live failures and
  prove that they never produce replay output or false success.
- JavaScript statement and branch coverage are reported separately and do not substitute
  for acceptance coverage.

## Consequences

- Smoke tests remain useful but no longer satisfy release evidence on their own.
- Route and API manifests are versioned inputs to coverage reporting so new surfaces cannot
  silently bypass tests.
- Role identities, replay packages, failure injection, and clean test-state reset become
  required fixtures.
- The current Playwright workspace, project matching, selectors, and CI integration need
  migration; this ADR does not claim that coverage is already complete.

## Supersedes

- Supersedes ADR-0013.
- Amends ADR-0015 by defining evidence for the single canonical frontend.

## Related

- `specs/003-offer-generation/spec.md`
- `tests/e2e/`
