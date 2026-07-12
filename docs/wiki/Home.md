# Elcathon Offer Platform

Elcathon governs source-grounded offer preparation from ingestion through review, approval, and
deterministic export.

The web application includes a guided Stream Studio for typed DOCX/XLSX mappings, calculations,
web views, safe AI configuration proposals, and profile-derived runtime presets. Offer dashboards
project progress and the next legal action from the same traceable ledger used by focused workflow
views and final exports.

## Quick Start

```bash
npm ci
task env:init
task infra:up
```

Start `task dev:spring`, `task dev:docgen`, and `task dev:frontend` in separate terminals. The
canonical UI is at `http://localhost:4200`; all browser business requests go through Spring at
`http://localhost:8080`.

## Runtime At A Glance

```text
Angular -> Spring Boot -> PostgreSQL/pgvector
                       -> S3-compatible object storage (MinIO locally)
                       -> deterministic DOCX/XLSX renderer
```

Spring owns authorization, pgvector retrieval snapshots, revisions, approval, export orchestration,
checksums, and stored artifacts. Each generation attempt freezes the ranked source chunks used by
its citations. FastAPI receives a fully resolved payload and renders it without business decisions
or fallback output.

## Components

| Component | Location | Role |
|-----------|----------|------|
| Canonical UI | `apps/frontend-vibe` | Angular 21 + PrimeNG workflow |
| API | `apps/api-spring` | Spring Boot orchestration and business state |
| Renderer | `apps/docgen-fastapi` | Deterministic DOCX/XLSX bytes |
| API client | `packages/api-client` | Generated TypeScript contract client |
| Runtime | `infra/compose` | PostgreSQL and MinIO; optional full application stack |

## Pages

- [Architecture](Architecture)
- [Component Map](Component-Map)
- [Local Runtime](Local-Runtime)
- [Decisions](Decisions)
- [CI/CD](CI-CD)
- [SpecKit Workflow](SpecKit-Workflow)
- [GitNexus Workflow](GitNexus-Workflow)
- [Source Corpus](Source-Corpus)
- [Agent Update Rules](Agent-Update-Rules)

Wiki Markdown is versioned under `docs/wiki/` and published with
`python scripts/sync_wiki.py` or the wiki-sync workflow after a merge to `main`.
