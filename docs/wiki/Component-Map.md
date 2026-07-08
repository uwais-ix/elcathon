# Component Map

## `apps/api-spring`

Spring Boot Offer Engine.

Owns:

- REST API
- domain and stream config
- stream runs
- resource ingestion
- Spring AI and fixture skill execution
- RAG and pgvector retrieval
- artifacts and source traces
- calculations
- gates and approvals
- audit and feedback
- export orchestration

## `apps/docgen-fastapi`

FastAPI document producer.

Owns:

- `/health`
- `/produce`
- DOCX/XLSX/PDF rendering
- manifest and checksum response

Does not own business logic or durable business state.

## `apps/frontend-vibe`

Angular + PrimeNG MVP.

Owns:

- fast demo workflow
- stream/run screens
- artifact/gate/export panels
- Catppuccin PrimeNG preset usage

## `apps/frontend-crafted`

Polished Angular demo app.

Owns:

- high-quality demo experience
- same API flow as vibe app
- richer presentation of traces, calculations, and gates

## Shared Packages

- `packages/api-client`: generated TypeScript client.
- `packages/shared-fixtures`: cross-component contract fixtures.
- `packages/theme-catppuccin`: PrimeNG token preset.

## Infra

- `infra/compose`: local stateful services.
- `.env.example`: local configuration contract.
- `Taskfile.yml`: future cross-platform command surface.
