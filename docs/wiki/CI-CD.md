# CI/CD

## Workflow Files

```text
.github/workflows/
├── ci.yml          # Path-filtered multi-job CI pipeline
└── wiki-sync.yml   # Push docs/wiki/ → GitHub Wiki
```

## CI Pipeline

**File:** `.github/workflows/ci.yml`

Triggered on push and pull request to `main` and `lane/*` branches, but only when changed paths match one or more component groups.

### Path Filtering Per Job

| Job | Trigger Paths |
|-----|--------------|
| **backend** | `apps/api-spring/**` |
| **docgen** | `apps/docgen-fastapi/**` |
| **frontend-vibe** | `apps/frontend-vibe/**`, `packages/theme-catppuccin/**` |
| **frontend-crafted** | `apps/frontend-crafted/**` |
| **compose** | `infra/**` |
| **docs** | `docs/**`, `*.md` |
| *all jobs* | `.github/workflows/*`, `.github/dependabot.yml` |

### Job Steps

**backend** (Java 21, Maven):
- `setup-java` with Temurin 21 + Maven cache
- `./mvnw verify -B`

**docgen** (Python 3.12):
- `setup-python` with pip cache from `pyproject.toml`
- `pip install -e ".[dev]"`
- `ruff check`
- `pytest`

**frontend-vibe** (Node 22):
- `setup-node` with npm cache from `package-lock.json`
- `npm ci`
- `npm run build`

**frontend-crafted** (Node 22):
- `setup-node` with npm cache from `package-lock.json`
- `npm ci`
- `npm run build`

**compose:**
- `docker compose config` (syntax validation only)

**docs:**
- Verifies all markdown files in `docs/` exist and are non-empty

### Concurrency

```yaml
concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true
```

Cancels in-progress CI runs for the same branch when a new push arrives.

### Current Status

✅ All jobs pass on the default branch.
✅ Path filtering ensures unrelated changes don't trigger unnecessary builds.
✅ Works on both direct pushes and pull requests.

## Wiki Sync

**File:** `.github/workflows/wiki-sync.yml`

Triggered on push to `main` when `docs/wiki/**`, `scripts/sync_wiki.py`, or the workflow itself changes.

The workflow:
1. Checks if the repository has GitHub Wiki enabled (`has_wiki` property).
2. Checks if the wiki Git repository is reachable.
3. If both checks pass, runs `scripts/sync_wiki.py` to push `docs/wiki/` content to the GitHub Wiki.
4. If either check fails, the wiki pages remain repo-owned and are accessible directly in the repository.

For private repositories on GitHub Free, GitHub Wiki may be unavailable. The workflow handles this gracefully.

Manual sync:

```bash
python scripts/sync_wiki.py
```

## CD

Not yet implemented. Planned after the local vertical slice is stable:

- Container image build and push (Spring Boot + FastAPI).
- OIDC-based cloud deployment where possible.
- Environment promotion (dev → staging → production).
