# Elcathon

Elcathon is a private monorepo for a governed offer-generation platform. A single Angular
application drives offer preparation; Spring Boot owns business state, authorization,
orchestration, and stored exports; FastAPI only renders resolved approved payloads.

## Runtime

```text
Angular :4200 -> Spring Boot :8080 -> PostgreSQL/pgvector :55432
                             |      -> MinIO :9000
                             `-----> deterministic renderer :8090
```

The browser does not call the renderer, object storage, or an AI provider directly. The active
local infrastructure profile contains PostgreSQL and MinIO only.

## Components

| Path | Responsibility |
|------|----------------|
| `apps/frontend-vibe` | Canonical Angular 21 + PrimeNG application |
| `apps/api-spring` | Spring Boot API and business orchestration |
| `apps/docgen-fastapi` | Internal deterministic DOCX/XLSX renderer |
| `packages/api-client` | TypeScript client generated from the Spring OpenAPI contract |
| `packages/theme-catppuccin` | PrimeNG design tokens |
| `infra/compose` | PostgreSQL, MinIO, and full-stack Compose definitions |
| `tests/e2e` | Playwright system tests |

## Start Locally

Install Java 21, Node 22, Python 3.12 with `uv`, Docker Compose, and optionally Task 3.

```bash
npm ci
task env:init
task infra:up
```

Then start one process in each terminal:

```bash
task dev:spring
task dev:docgen
task dev:frontend
```

The complete containerized stack is available with `task infra:up:full`. Run the complete release
gate from the repository root; it starts PostgreSQL and MinIO before Playwright executes its API
and browser projects:

```bash
npm run verify
```

See [local development](docs/local-development.md), [architecture](docs/architecture.md), and
[CI/CD](docs/ci-cd.md).

## SpecKit And GitNexus

Feature artifacts live under `specs/`. The repository is indexed with:

```bash
gitnexus analyze --name elcathon --index-only /home/uwaisix/elcathon
```

## Wiki

Canonical wiki source lives in [docs/wiki](docs/wiki/Home.md). Publish committed wiki changes
with `python scripts/sync_wiki.py`; the wiki-sync workflow performs the same operation after a
merge to `main` when the GitHub Wiki repository is available.
