# Elcathon

Private monorepo for an offer operating system MVP.

The goal is to prove that configurable offer streams can govern AI-assisted offer work: source ingestion, stream-scoped RAG, structured artifacts, calculation graphs, template-based exports, gates, approvals, audit, and feedback.

## Architecture

```text
frontend-vibe      \
frontend-crafted    -> Spring Boot Offer Engine -> PostgreSQL + pgvector
                                      |          -> Object Storage (S3-compatible; MinIO local/CI)
                                      |          -> Spring AI or fixtures
                                      |          -> Python document producer
                                      |
                                      optional   -> Neo4j projection
```

Phase 1 deliberately has no gateway. Angular calls Spring Boot directly. Spring Boot calls the Python renderer internally.

## Components

```text
apps/
  api-spring/          Spring Boot REST API and orchestration
  docgen-fastapi/      FastAPI DOCX/XLSX/PDF renderer
  frontend-vibe/       Angular + PrimeNG quick MVP
  frontend-crafted/    Angular polished demo app
packages/
  api-client/          generated TypeScript client
  shared-fixtures/     contract/demo fixtures
  theme-catppuccin/    PrimeNG token preset
infra/
  compose/             local dependency stack
docs/
  adr/                 architecture decisions
```

The app folders are created during the scaffold phase. This foundation commit defines the target shape first.

## Local Runtime

Default runtime model:

- Docker Compose: PostgreSQL/pgvector, Object Storage (S3-compatible; MinIO local/CI), optional Ollama, optional Neo4j.
- Native processes: Spring Boot, FastAPI, Angular apps.

Target commands after scaffold:

```bash
task doctor
task env:init
task infra:up
task dev
task test
```

See [local development](docs/local-development.md) and [runtime topology](docs/runtime-topology.md).

## SpecKit

SpecKit is installed in this repo with Codex as the default integration and Claude/opencode integrations available.

Use SpecKit to refine scope after the component skeleton exists:

```text
$speckit-constitution
$speckit-specify
$speckit-plan
$speckit-tasks
```

## GitNexus

GitNexus is configured globally but this repo must be indexed after scaffold:

```bash
gitnexus analyze --name elcathon --index-only /home/uwaisix/elcathon
```

See [GitNexus policy](docs/gitnexus.md).

## Wiki

Canonical wiki markdown lives in [docs/wiki](docs/wiki/Home.md). Agents update those files in normal commits, then publish them to the GitHub Wiki with:

```bash
python scripts/sync_wiki.py
```

GitHub Actions also syncs `docs/wiki/**` to the repository wiki on pushes to `main` when the wiki Git repository is available.

Note: GitHub Wiki is unavailable for private repositories on GitHub Free. In that case, or before the `.wiki.git` repository is initialized, `docs/wiki/**` remains the canonical wiki source and the workflow skips publishing.
