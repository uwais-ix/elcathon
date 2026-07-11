# Subagent And Worktree Plan

## Goal

Deliver `003-offer-generation` through contract-first, disjoint implementation lanes. The
coordinator owns the feature contract, integration order, shared decisions, and final
evidence. A worker owns only its declared paths and reports changes and verification.

This plan describes the next migration. It does not imply that the target architecture or
coverage is already implemented.

## Integration Branch And Worktrees

Use `003-offer-generation` as the integration branch in:

```text
.worktrees/003-offer-generation
```

After the feature spec and plan are stable, create short-lived lane branches and local
worktrees from the same reviewed base:

```text
.worktrees/003-contracts
.worktrees/003-backend
.worktrees/003-docgen
.worktrees/003-frontend
.worktrees/003-playwright
.worktrees/003-runtime
```

`.worktrees/` remains ignored. Never put a worktree inside an application directory.

## Dependency Order

```mermaid
flowchart TD
  Spec[SpecKit spec, plan, data model, tasks]
  Contracts[Contracts and generated client]
  Backend[Spring ledger and workflow]
  Docgen[Deterministic renderer]
  Frontend[Canonical Angular workflow]
  Runtime[Runtime and CI migration]
  E2E[Playwright evidence]
  Integration[Integrated acceptance run]

  Spec --> Contracts
  Contracts --> Backend
  Contracts --> Docgen
  Contracts --> Frontend
  Backend --> Frontend
  Backend --> E2E
  Docgen --> E2E
  Frontend --> E2E
  Runtime --> E2E
  Backend --> Integration
  Docgen --> Integration
  Frontend --> Integration
  E2E --> Integration
```

Contract fixtures and replay packages can unblock parallel implementation, but a fixture
must never be treated as silent live-AI fallback or release proof for behavior it does not
exercise.

## Lane Ownership

### Coordinator And Specification

Write scope:

- `.specify/**`
- `specs/003-offer-generation/**`
- `docs/architecture.md`
- `docs/adr/**`
- `docs/wiki/**`
- `/home/uwaisix/workspace/projects/elcathon/**`

Responsibilities:

- freeze roles, transitions, state ownership, and acceptance obligations;
- own the data model and public/internal contracts;
- maintain the requirement-to-Playwright evidence matrix;
- resolve changes that cross lane boundaries;
- keep target, current gaps, and migration status distinct.

### Contracts

Write scope:

- `specs/003-offer-generation/contracts/**`
- `packages/api-client/**`
- contract generation and drift-check scripts assigned by the coordinator

Responsibilities:

- version the Spring public OpenAPI contract;
- version the Spring-to-FastAPI render contract;
- generate the canonical TypeScript client;
- provide replay, error, and renderer contract fixtures;
- fail CI when a checked-in generated client drifts.

This lane must not create a second hand-written frontend DTO model.

### Backend

Write scope:

- `apps/api-spring/**`

Responsibilities:

- implement the relational revision ledger and migrations;
- implement Offer Definition, Source Intake, Offer Execution, Governance, Governed
  Learning, Export Orchestration, and Identity/Audit boundaries;
- enforce roles, transition legality, separation of duties, optimistic concurrency, and
  idempotency;
- implement explicit `LIVE` and `REPLAY` attempts without fallback;
- provide public OpenAPI operations and contract/integration tests;
- replace fabricated success and generic error behavior with durable outcomes.

All Spring changes stay in one lane to avoid overlapping package and migration edits.

### Document Renderer

Write scope:

- `apps/docgen-fastapi/**`

Responsibilities:

- consume only the versioned resolved render contract;
- produce deterministic DOCX and XLSX assets and manifest metadata;
- normalize volatile file metadata before integrity calculation;
- return explicit partial/failure outcomes without fabricated assets;
- keep AI, retrieval, gates, approval, and durable business state out of Python;
- add renderer and contract tests.

### Canonical Frontend

Write scope:

- `apps/frontend-vibe/**`
- `packages/theme-catppuccin/**`
- deletion of `apps/frontend-crafted/**` only in the coordinator-approved retirement task

Responsibilities:

- consume `packages/api-client` and remove parallel transport DTOs;
- implement the Author, Reviewer, Approver, and Admin journeys;
- expose persisted loading, empty, failure, denial, stale, and retry states;
- implement source/citation navigation, revision comparison, gates, approval, and export;
- meet keyboard, focus, semantic labeling, responsive layout, and error-integrity rules;
- remove or rebuild prototype routes that rely on fabricated data;
- migrate only useful visual treatment from the deprecated frontend.

No new behavior may be added to `frontend-crafted`.

### Playwright Evidence

Write scope:

- `tests/e2e/**`
- root Playwright package/config files assigned by the coordinator
- `specs/003-offer-generation/requirements-traceability.md`
- `specs/003-offer-generation/test-matrix.md`

Responsibilities:

- maintain separate canonical-UI and public-API Playwright projects;
- map every requirement outcome, role branch, route, operation, transition, failure, and
  frontend regression to stable test IDs;
- implement deterministic replay setup, role identities, clean state reset, and fault
  injection;
- reject skips, focus, unexpected console errors, and unhandled request failures;
- produce the 100 percent behavioral coverage report defined by ADR-0019.

This lane may expose missing application behavior but must not patch application code.

### Runtime And CI

Write scope:

- `infra/**`
- `scripts/**`
- `Taskfile.yml`
- `.env.example`
- `.github/workflows/**`
- runtime and CI docs assigned by the coordinator

Responsibilities:

- make renderer URLs and health checks consistent in native and Compose modes;
- provide explicit replay and live profiles;
- remove `frontend-crafted` and Neo4j from the target runtime;
- run generated-client drift, backend, renderer, frontend, and Playwright gates;
- keep fixtures and paths Windows-safe and document Linux/WSL/Windows differences.

## Integration Rules

1. A lane must not edit another lane's files without coordinator reassignment.
2. Shared contract changes return to the Contracts lane before consumer changes merge.
3. Each branch starts from the same reviewed specification/contract baseline.
4. The coordinator integrates in dependency order and resolves schema/client regeneration.
5. Do not merge a lane with failing focused checks, skipped required evidence, or unreported
   browser console/request errors.
6. Preserve user and other-lane changes in dirty worktrees; never reset or overwrite them.
7. Keep the ignored source corpus out of Git. Curated fixtures must be legally usable,
   minimal, deterministic, and Windows-safe.
8. Do not push or publish wiki changes without explicit user direction.

## Worker Handoff

Every worker returns:

```text
branch and worktree
files changed
contract/schema assumptions
commands run with pass/fail counts
known gaps or follow-up tasks
```

The coordinator checks `git diff --check`, focused tests, generated artifacts, and contract
drift before integration.

## Integration Verification

After all lanes integrate:

1. Run Spring unit, integration, authorization, and contract tests.
2. Run FastAPI renderer and deterministic-checksum tests.
3. Build the generated client and canonical Angular application.
4. Validate minimal replay and full container topologies.
5. Run the complete Playwright matrix with no skips or unexpected browser/request errors.
6. Validate the requirement, route, API, role, and transition coverage report at 100 percent.
7. Run `gitnexus analyze --name elcathon --index-only /home/uwaisix/elcathon`, then
   `gitnexus status` and `gitnexus detect-changes --scope all`.
8. Update current-gap documentation only after the corresponding evidence passes.
