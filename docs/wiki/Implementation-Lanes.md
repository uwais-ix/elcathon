# Implementation Lanes

Work happens in isolated worktrees with disjoint write scopes.

Detailed lane plan: https://github.com/uwais-ix/elcathon/blob/main/docs/subagent-worktree-plan.md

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

## Merge Order

```text
foundation
  -> contract-openapi
  -> infra-runtime
  -> backend-core + docgen-fastapi + frontend-vibe + frontend-crafted
  -> ci-cd
  -> integration vertical slice
```

## Agent Rule

Each worker receives:

- exact write scope
- expected commands
- known dependencies
- instruction not to revert other lanes
- final report listing changed files and tests

The coordinator integrates and runs cross-component checks.
