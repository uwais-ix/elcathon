# Subagent And Worktree Plan

## Goal

Build top-down with clear contracts and parallel lanes. The coordinator owns architecture, contracts, and integration. Workers own disjoint write scopes in isolated worktrees.

## Branch And Worktree Layout

Use project-local worktrees:

```text
.worktrees/foundation
.worktrees/contract-openapi
.worktrees/infra-runtime
.worktrees/backend-core
.worktrees/docgen-fastapi
.worktrees/frontend-vibe
.worktrees/frontend-crafted
.worktrees/ci-cd
```

`.worktrees/` is ignored.

## Lane Order

```mermaid
flowchart TD
  Foundation[foundation/docs/spec-kit]
  Contract[contract-openapi]
  Infra[infra-runtime]
  Backend[backend-core]
  Docgen[docgen-fastapi]
  Vibe[frontend-vibe]
  Crafted[frontend-crafted]
  CI[ci-cd]
  Integration[integration vertical slice]

  Foundation --> Contract
  Foundation --> Infra
  Contract --> Backend
  Contract --> Docgen
  Contract --> Vibe
  Contract --> Crafted
  Infra --> Backend
  Infra --> Docgen
  Backend --> Integration
  Docgen --> Integration
  Vibe --> Integration
  Crafted --> Integration
  CI --> Integration
```

## Lanes

### Foundation

Write scope:

- `docs/**`
- `README.md`
- `.specify/**`
- `.agents/**`
- `.claude/**`
- `.opencode/**`
- workspace docs under `/home/uwaisix/workspace/projects/elcathon`

Output:

- architecture pack
- SpecKit setup
- GitNexus policy
- runtime plan

### Contract OpenAPI

Write scope:

- `docs/api-contract.md`
- `packages/shared-fixtures/**`
- later `apps/api-spring` OpenAPI config

Output:

- first DTOs and endpoint shapes
- fixture payloads for frontends and backend

### Infra Runtime

Write scope:

- `infra/**`
- `Taskfile.yml`
- `.env.example`
- `scripts/**`

Output:

- Compose stack
- doctor/env/runtime commands
- reset and URL helpers

### Backend Core

Write scope:

- `apps/api-spring/**`

Output:

- health
- domain/stream seed endpoints
- stream run endpoints
- fixture-backed artifacts
- gates
- export orchestration stub

### Docgen FastAPI

Write scope:

- `apps/docgen-fastapi/**`

Output:

- health
- `/produce`
- deterministic XLSX or DOCX output
- manifest/checksum

### Frontend Vibe

Write scope:

- `apps/frontend-vibe/**`
- `packages/theme-catppuccin/**`

Output:

- PrimeNG themed workflow
- stream list
- run workspace
- artifacts/gates/export panels

### Frontend Crafted

Write scope:

- `apps/frontend-crafted/**`

Output:

- polished shell
- same workflow using shared fixtures/client
- demo-focused source trace and gates

### CI/CD

Write scope:

- `.github/workflows/**`
- docs updates for CI

Output:

- path-aware CI
- build/test jobs
- initial smoke workflow

## Integration Rules

- No lane edits another lane's files without coordinator approval.
- Shared contracts go through `packages/shared-fixtures` and OpenAPI.
- Frontends may start with fixtures, then switch to generated API client.
- Backend may start with fixture AI output, then switch to Spring AI.
- Merge lanes only after their local smoke checks pass.

## Subagent Execution

Use worker agents for independent lanes. Tell each worker:

- exact write scope
- other lanes exist
- do not revert others' changes
- return changed files and test commands

Use reviewers after each lane:

1. spec compliance review
2. code quality review
3. integration smoke after merge
