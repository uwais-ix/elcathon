# Architecture

## Component Map

```
┌──────────────────────┐   ┌──────────────────────┐
│  frontend-vibe       │   │  frontend-crafted     │
│  (Angular + PrimeNG) │   │  (Angular + SCSS)     │
│  :4200               │   │  :4201                │
└─────┬────────────────┘   └─────┬────────────────┘
      │ HTTP REST                │ HTTP REST
      ▼                          ▼
┌──────────────────────────────────────────────┐
│         Spring Boot Offer Engine             │
│         apps/api-spring :8080                │
│                                              │
│  ┌─────────┐ ┌──────────┐ ┌──────────────┐  │
│  │ Domain  │ │ Stream   │ │ Run/Resource │  │
│  │ Config  │ │ Mgmt     │ │ Workspace    │  │
│  └─────────┘ └──────────┘ └──────────────┘  │
│  ┌─────────┐ ┌──────────┐ ┌──────────────┐  │
│  │ Skills/ │ │ Export   │ │ Gates/       │  │
│  │ Fixture │ │ Client   │ │ Approvals    │  │
│  └─────────┘ └──────────┘ └──────────────┘  │
└────┬────────────┬───────────────┬────────────┘
     │            │               │
     ▼            ▼               ▼
┌─────────┐ ┌──────────┐ ┌──────────────┐
│PostgreSQL│ │  MinIO   │ │ FastAPI      │
│+pgvector │ │ S3-obj   │ │ docgen :8090 │
│:55432    │ │ :9000    │ │ DOCX/XLSX/PDF│
└─────────┘ └──────────┘ └──────────────┘
                        ┌──────────────┐
                        │  Ollama      │
                        │  (optional)  │
                        │  :11434      │
                        └──────────────┘
                        ┌──────────────┐
                        │  Neo4j       │
                        │  (optional)  │
                        │  :7475       │
                        └──────────────┘
```

## Application Directories

| Directory | Tech | Role |
|-----------|------|------|
| `apps/api-spring` | Spring Boot 3.3.5 / Java 21 | REST API, domain & stream config, runs, resource ingestion, skill execution (fixture or Spring AI), RAG/pgvector retrieval, calculations, gates, approvals, audit, export orchestration |
| `apps/docgen-fastapi` | FastAPI / Python 3.12 | Renders resolved documents (DOCX/XLSX/PDF). Stateless — no business logic or durable state. |
| `apps/frontend-vibe` | Angular 21 + PrimeNG | Fast demo workflow with Catppuccin-themed PrimeNG components. Stream/run screens, artifact/gate/export panels. |
| `apps/frontend-crafted` | Angular 21 + SCSS | Polished demo experience. Same API flow as vibe, richer presentation of traces, calculations, gates. No UI library — hand-crafted SCSS. |
| `infra/compose/` | Docker Compose | Local stateful services: PostgreSQL+pgvector, MinIO, optional Ollama and Neo4j. |

## Packages

| Package | Contents |
|---------|----------|
| `packages/theme-catppuccin` | PrimeNG preset token set (Catppuccin Mocha) consumed by `frontend-vibe` |
| `packages/shared-fixtures` | Cross-component contract fixtures (planned, not yet scaffolded) |

## API Contract Flow

```
Angular (vibe / crafted)
    │  GET/POST/PUT/DELETE /api/domains, /api/streams, /api/runs, ...
    │  Content-Type: application/json
    ▼
Spring Boot Offer Engine
    │  ──► PostgreSQL (JPA + Flyway migrations)
    │  ──► MinIO (S3-compatible object storage via AWS SDK)
    │  ──► FixtureSkillService (Phase 1: fixture-backed skills)
    │  ──► FastApiClient (HTTP call to docgen for exports)
    │  ──► [Future] Spring AI / pgvector for RAG
    │
    ▼
FastAPI docgen
    │  POST /produce
    │  Body: resolved document data + export format
    │  Returns: generated file bytes + checksum
```

## Fixture-Backed Skills (Phase 1)

In Phase 1, skills do not call real AI models. Instead, `FixtureSkillService` returns canned responses from shared fixture files. This lets the vertical slice work end-to-end without Ollama or an AI API key.

| Skill | Fixture | Real Provider (future) |
|-------|---------|----------------------|
| Analysis | Pre-baked requirement/risk rows | Spring AI + pgvector RAG |
| Calculation | Static graph evaluation | Configurable formula engine |
| Gates | Rule-based gate pass/fail | Configurable gate chain |

## Phase 1 Principles

- No gateway (Angular → Spring Boot directly).
- Spring Boot owns API, state, AI/RAG, skills, calculations, gates, approvals, audit, export orchestration.
- PostgreSQL with pgvector is authoritative truth store.
- MinIO stores uploaded and generated binaries (provider-neutral S3 contract).
- FastAPI renders resolved documents only — no business logic.
- Neo4j is optional projection, not source of truth.

## First Vertical Slice

```text
seed domains and stream
  → create stream run
  → upload RFP metadata
  → ingest fixture content
  → run analysis skill with fixture fallback
  → persist requirement/risk rows
  → show rows in both Angular apps
  → edit one row
  → evaluate calculation graph fixture
  → show gates
  → call FastAPI to generate draft export
```
