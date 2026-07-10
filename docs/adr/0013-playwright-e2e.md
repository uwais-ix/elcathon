# ADR-0013: Playwright E2E Testing

Date: 2026-07-08
Status: Superseded by ADR-0019

## Context

Unit tests cover individual components but don't verify end-to-end behavior across the full stack. Manual testing is time-consuming and inconsistent. We need automated E2E tests that cover API contracts and UI flows.

## Decision

- Use **Playwright** as the E2E test framework
- Organize tests into 3 projects in `tests/e2e/`:
  1. **API Smoke Tests** — `api-smoke.spec.ts` — 8 tests covering domains, streams, runs, users, audit, feedback, suggestions
  2. **Frontend Vibe UI Tests** — `frontend-vibe-smoke.spec.ts` — 4 tests: stream list, navigation, admin pages
  3. **Frontend Crafted UI Tests** — `frontend-crafted-smoke.spec.ts` — 3 tests: streams, admin, users
- Run against locally running services (Spring Boot :8080, Angular :4200/:4201)
- `request` context for API tests, `page` context for UI tests
- Tests are smoke-level — verify components load and basic flows work

## Consequences

- 15+ smoke tests catch regressions before deployment
- API tests verify backend contracts independently of UI
- UI tests verify app mounting and navigation
- Playwright's auto-waiting reduces flaky assertions
- Easy CI integration (headless mode)
- Tests can be run via `task test:e2e` or `npx playwright test`

## Related

- `tests/e2e/` — test specs and playwright.config.ts
- `Taskfile.yml` — `test:e2e` task
