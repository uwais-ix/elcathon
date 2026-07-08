# CI/CD

## Goal

Start with fast CI for every pull request and push. Add CD only after the vertical slice runs locally.

GitHub Actions is appropriate for this private monorepo. Keep jobs path-aware and cache dependencies.

## CI Workflow

Target file:

```text
.github/workflows/ci.yml
```

Jobs:

```text
docs:
  markdown checks
  SpecKit artifact presence

infra:
  docker compose config
  env example validation (OBJECT_STORAGE_* + optional local MinIO bootstrap vars)

backend:
  setup Java 21
  Maven test/package for apps/api-spring

python:
  setup Python/uv
  ruff
  pytest for apps/docgen-fastapi

frontend:
  matrix app=[frontend-vibe, frontend-crafted]
  setup Node
  pnpm install
  lint/test/build

integration-smoke:
  starts minimal compose stack
  runs Spring and FastAPI smoke checks
  validates artifact manifest/checksum contract before any storage write
  optional after basic skeleton exists
```

## Path Filters

Use path filters to avoid spending minutes on unrelated jobs:

```text
apps/api-spring/**         -> backend
apps/docgen-fastapi/**     -> python
apps/frontend-vibe/**      -> frontend vibe
apps/frontend-crafted/**   -> frontend crafted
infra/**                   -> infra
docs/**, .specify/**       -> docs
```

Run full CI on `main` even if path filters are used on pull requests.

## CD Later

Add release workflow only after local demo is stable:

```text
.github/workflows/release.yml
```

Expected jobs:

- build backend image
- build docgen image
- build static Angular artifacts
- publish images/packages
- deploy to selected target

Use GitHub OIDC for cloud deployment where possible. Avoid long-lived cloud deploy secrets.

## Wiki Sync

`docs/wiki/**` is the repo-owned source of truth for wiki pages. The `wiki-sync` workflow publishes it only when GitHub reports the repository wiki is enabled and the `.wiki.git` repository is reachable.

GitHub Wiki is unavailable for private repositories on GitHub Free. If `has_wiki` is false or the wiki Git repository returns `Repository not found`, the workflow skips publishing and leaves `docs/wiki/**` as canonical documentation.

## GitHub Docs Used

- GitHub Actions workflow syntax
- Node build/test caching with setup-node
- matrix jobs
- deployment environments
- OIDC for cloud credentials
- GitHub Wiki availability and local wiki editing
