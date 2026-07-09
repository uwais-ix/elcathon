# CI/CD

## Workflow Files

```
.github/workflows/
├── ci.yml          # Path-filtered multi-job CI pipeline (5 jobs)
└── wiki-sync.yml   # Push docs/wiki/ → GitHub Wiki on main
```

## Dependabot

```
.github/dependabot.yml
```

Weekly dependency updates for:

| Ecosystem | Location | Labels |
|-----------|----------|--------|
| npm | `apps/frontend-vibe` | dependencies, frontend |
| npm | `apps/frontend-crafted` | dependencies, frontend |
| maven | `apps/api-spring` | dependencies, backend |
| pip | `apps/docgen-fastapi` | dependencies, docgen |
| github-actions | `/` | dependencies, ci |

## CI Pipeline

**File:** `.github/workflows/ci.yml`

Triggered on push and pull request to `main` and `lane/*` branches. Path-filtered — only runs jobs for changed components.

### Path Filtering

The `changes` job detects which components changed using `git diff --name-only` and sets boolean outputs per group:

| Output | Trigger Paths |
|--------|--------------|
| `backend` | `apps/api-spring/**` |
| `docgen` | `apps/docgen-fastapi/**` |
| `frontend-vibe` | `apps/frontend-vibe/**`, `packages/theme-catppuccin/**` |
| `frontend-crafted` | `apps/frontend-crafted/**` |
| `compose` | `infra/**` |
| `docs` | `docs/**`, `*.md` |

Changes to `.github/workflows/*` or `.github/dependabot.yml` trigger all jobs.

### Job Definitions

| Job | Needs | Condition | Runner | Steps |
|-----|-------|-----------|--------|-------|
| `changes` | — | always | ubuntu-latest | `actions/checkout@v4`, git diff per group |
| `backend` | changes | `backend==true` | ubuntu-latest | `setup-java` (Temurin 21, Maven cache), `./mvnw verify -B` |
| `docgen` | changes | `docgen==true` | ubuntu-latest | `setup-python` (3.12, pip cache), `pip install -e ".[dev]"`, `ruff check`, `pytest` |
| `frontend-vibe` | changes | `frontend-vibe==true` | ubuntu-latest | `setup-node` (22, npm cache), `npm ci`, `npm run build` |
| `frontend-crafted` | changes | `frontend-crafted==true` | ubuntu-latest | `setup-node` (22, npm cache), `npm ci`, `npm run build` |
| `compose` | changes | `compose==true` | ubuntu-latest | `docker compose config` (syntax validation) |
| `docs` | changes | `docs==true` | ubuntu-latest | Check all markdown files exist and are non-empty |

### Concurrency

```yaml
concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true
```

Cancels in-progress CI runs for the same branch when a new push arrives.

### Current Status

- All jobs pass on the default branch
- Path filtering ensures unrelated changes don't trigger unnecessary builds
- Works on both direct pushes and pull requests
- Environment versions: Node 22, Java 21, Python 3.12

## Wiki Sync

**File:** `.github/workflows/wiki-sync.yml`

Triggered on push to `main` when `docs/wiki/**`, `scripts/sync_wiki.py`, or the workflow itself changes. Also supports `workflow_dispatch`.

The workflow:
1. Checks out the repository
2. Checks if GitHub Wiki is enabled (`has_wiki` property)
3. Checks if the wiki Git repository is reachable
4. If both pass, runs `scripts/sync_wiki.py` to push `docs/wiki/` content to the GitHub Wiki
5. If either check fails, wiki pages remain repo-owned

Manual sync:
```bash
python scripts/sync_wiki.py
```

## How to Add a New Job

1. Add path detection in the `changes` job's case statement
2. Add the job definition with `needs: changes` and `if: needs.changes.outputs.<name> == 'true'`
3. Add the new output to the `changes` job's outputs block

## How to Test CI Locally

```bash
# Simulate the changes detection
BASE=$(git merge-base HEAD main)
git diff --name-only "$BASE" HEAD

# Run specific checks
cd apps/api-spring && ./mvnw verify -B
cd apps/docgen-fastapi && pip install -e ".[dev]" && ruff check . && pytest
cd apps/frontend-vibe && npm ci && npm run build
docker compose -f infra/compose/docker-compose.yml config
```

## CD

Not yet implemented. Planned after the local vertical slice is stable:
- Container image build and push (Spring Boot + FastAPI)
- OIDC-based cloud deployment
- Environment promotion (dev → staging → production)
