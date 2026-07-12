# Implementation Lanes

Feature `003-offer-generation` uses an integration worktree plus bounded lanes with disjoint write
scopes. The coordinator owns contracts, cross-lane decisions, integration order, and final evidence.

```text
.worktrees/003-offer-generation   integration
.worktrees/003-contracts          canonical contracts and generated client
.worktrees/003-backend            Spring ledger and workflow
.worktrees/003-docgen             deterministic renderer
.worktrees/003-frontend           canonical Angular application
.worktrees/003-playwright         browser/API evidence
.worktrees/003-runtime            Compose, automation, and CI
```

The implementation has been integrated into `003-offer-generation`; the final verification and
GitNexus refresh still occur from that worktree. Do not recreate a lane simply to edit already
integrated files.

## Rules

1. Declare exact write paths before a worker edits.
2. Return shared contract changes to the contract owner before consumer regeneration.
3. Do not reset or overwrite another lane's dirty changes.
4. Integrate in dependency order: contracts, backend/renderer, frontend, runtime, Playwright.
5. A worker reports files, assumptions, exact checks, and remaining gaps.
6. Only the coordinator marks final evidence matrices and verification tasks complete.
7. Do not push or publish wiki changes without explicit user direction.

See `docs/subagent-worktree-plan.md` for the detailed lane contract.
