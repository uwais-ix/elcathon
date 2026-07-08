# Architecture

## Objective

Build a top-down MVP that first establishes all runtime components and contracts, then uses SpecKit to refine the exact feature depth.

The first demo stream is:

```text
domain: light
stream: light_maintenance_response
shared with: strategic_normal
```

## System Context

```mermaid
flowchart TD
  Vibe[Angular Vibe App<br/>PrimeNG + Catppuccin]
  Crafted[Angular Crafted App<br/>Polished Demo UX]
  Spring[Spring Boot Offer Engine]
  Pg[(PostgreSQL + pgvector)]
  ObjStore[(Object Storage<br/>S3-compatible)]
  Docgen[FastAPI Document Producer]
  AI[Spring AI Provider<br/>Ollama/OpenRouter/Fixture]
  Neo[(Optional Neo4j Projection)]

  Vibe --> Spring
  Crafted --> Spring
  Spring --> Pg
  Spring --> ObjStore
  Spring --> Docgen
  Spring --> AI
  Spring -. projection .-> Neo
  Docgen -. artifact bytes/manifest/checksum .-> Spring
```

## Component List

### `apps/api-spring`

Spring Boot Offer Engine. It is the only public backend API in Phase 1.

Responsibilities:

- domain and stream registry
- stream versions and sharing
- resource upload metadata
- ingestion orchestration
- document parsing coordination
- Spring AI skills and fixture fallback
- stream run lifecycle
- artifacts and source traces
- calculation graph evaluation
- gates, approvals, audit, feedback
- export orchestration
- calls to FastAPI document producer
- PostgreSQL persistence
- optional Neo4j projection writes

Initial implementation:

1. Create Spring Boot app with Java 21.
2. Add health endpoint and OpenAPI.
3. Add domain/stream seed model.
4. Add stream run creation.
5. Add fixture-backed artifact generation.
6. Add provider-neutral object storage wiring (S3-compatible) and PostgreSQL wiring.
7. Add FastAPI client after docgen exists.

### `apps/docgen-fastapi`

Python renderer. Internal service only.

Responsibilities:

- receive resolved render payloads
- generate DOCX/XLSX/PDF draft files
- return bytes, manifest, checksum, and optional suggested object key to Spring
- default behavior: Spring Boot controls storage writes via provider-neutral contract
- optional future path: return pre-signed PUT URLs for Spring-generated upload

Non-responsibilities:

- AI
- RAG
- business decisions
- gates
- approvals
- persistent business state

Initial implementation:

1. Create FastAPI app with `/health`.
2. Add `/produce` with deterministic fixture payload.
3. Generate a simple XLSX first.
4. Add DOCX after export contract stabilizes.

### `apps/frontend-vibe`

Fast Angular MVP for vibecoding.

Stack:

- Angular 21.2.x
- PrimeNG 21.1.x
- `@primeng/themes`
- PrimeIcons
- custom Catppuccin token preset

Responsibilities:

- prove end-to-end workflow quickly
- show stream selection
- create stream run
- upload document
- display artifact rows
- display gates/export state

Initial implementation:

1. Scaffold Angular app.
2. Add PrimeNG theme provider.
3. Add API base proxy to Spring Boot.
4. Build stream list and run workspace shell.
5. Consume generated API client once OpenAPI is stable.

### `apps/frontend-crafted`

Polished demo Angular app.

Stack:

- Angular 21.2.x
- custom SCSS design tokens
- Angular CDK where useful
- same API client as `frontend-vibe`

Responsibilities:

- turn the same backend flow into a strong demo experience
- show source trace, gates, and calculation confidence clearly
- avoid diverging from the API contract

Initial implementation:

1. Scaffold Angular app.
2. Create shell layout and route boundaries.
3. Use fixtures until backend endpoints exist.
4. Switch to generated client.

### `packages/api-client`

Generated TypeScript API client from Spring OpenAPI.

Initial implementation:

1. Define OpenAPI generation in Spring.
2. Add client generation command.
3. Publish locally as workspace package.
4. Both Angular apps consume it.

### `packages/shared-fixtures`

JSON fixtures shared by backend tests, Python tests, and frontend mocks.

Initial fixtures:

- domains
- streams
- stream run
- artifact rows
- gate results
- calculation graph
- export manifest

### `packages/theme-catppuccin`

PrimeNG preset adapter using Catppuccin colors. This is a small package because there is no stable official `@catppuccin/primeng` package.

### `infra/compose`

Local dependency stack.

Services:

- PostgreSQL with pgvector on host port `55432`
- S3-compatible object storage API `9000`, console `9001` (MinIO for local/CI)
- optional Ollama `11434`
- optional Neo4j HTTP `7475`, Bolt `7688`

## Data Ownership

```text
PostgreSQL:
  domains, streams, versions, resources, chunks, embeddings,
  skills, template definitions, runs, artifacts, calculations,
  gates, approvals, audit, feedback, exports

Object Storage:
  uploaded files, parsed manifests, generated docs/workbooks,
  export packs, checksums, and access metadata

Production policy options:
  AWS S3, Azure Blob, or GCS per corporate standard, with provider-specific TLS/encryption and audit logging

Private object-storage rules:
  private buckets, short-lived presigned PUT/GET only, no browser root credentials

Neo4j:
  optional read projection for explainability only
```

## Object Transfer Contract

FastAPI is an internal renderer and must not write directly to the production object store by default.

Default flow:

- Browser uploads resource metadata only to Spring Boot.
- Spring issues or stores presigned upload URLs for client-side storage uploads.
- FastAPI returns render bytes + manifest + checksum back to Spring.
- Spring validates checksums and stores object references in PostgreSQL with metadata owned by PostgreSQL.

## First Vertical Slice

```text
seed domains and stream
  -> create stream run
  -> upload RFP metadata
  -> ingest fixture content
  -> run analysis skill with fixture fallback
  -> persist requirement/risk rows
  -> show rows in both Angular apps
  -> edit one row
  -> evaluate calculation graph fixture
  -> show gates
  -> call FastAPI to generate draft export
```

## SpecKit Adaptation Point

After the skeleton supports the flow above with fixtures, use SpecKit to decide which areas need real implementation depth for the demo:

- real RAG or fixture RAG
- real document parsing or curated text extraction
- real XLSX formula import or fixed calculation graph
- one frontend or both frontends to demo
- Neo4j projection now or later
