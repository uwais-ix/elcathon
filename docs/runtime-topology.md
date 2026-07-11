# Runtime Topology

## Status

This page distinguishes the approved `003-offer-generation` target from the prototype
services still present in the repository. Ports are local-development defaults, not public
deployment contracts.

## Target Local Runtime

```mermaid
flowchart LR
  Browser[Browser]
  UI[Canonical Angular UI :4200]
  API[Spring Boot API :8080]
  Docgen[FastAPI renderer :8090]
  Pg[(PostgreSQL + pgvector :55432)]
  Objects[(MinIO S3 API :9000<br/>console :9001)]
  Live[Live AI provider<br/>optional for LIVE mode]
  Replay[Versioned replay packages<br/>required for REPLAY mode]

  Browser --> UI
  UI --> API
  API --> Pg
  API --> Objects
  API --> Docgen
  API -->|LIVE only| Live
  API -->|REPLAY only| Replay
  Docgen -->|bytes and manifest metadata| API
```

The browser calls Spring Boot only. Spring owns authorization and issues any temporary
presigned object URL. FastAPI, PostgreSQL, object storage, replay packages, and AI providers
are internal dependencies from the browser's perspective.

Neo4j and `frontend-crafted` are not part of the target topology. Their Compose entries and
port `4201` remain prototype migration debt until the corresponding removal phase lands.

## Host Ports

| Component | Host port | Target status | Notes |
| --- | ---: | --- | --- |
| Spring Boot | 8080 | Active | Public application API for local development |
| FastAPI renderer | 8090 | Active, internal | Must match Spring renderer configuration |
| Canonical Angular UI | 4200 | Active | Sole product interface |
| PostgreSQL | 55432 | Active, internal | Authoritative ledger and pgvector retrieval |
| MinIO S3 API | 9000 | Active, internal | Local provider-neutral object-store implementation |
| MinIO console | 9001 | Development only | Administrative access, never called by the UI |
| Ollama | 11434 | Optional live adapter | Used only when the attempt explicitly selects `LIVE` |
| Crafted Angular UI | 4201 | Deprecated | Remove from Compose, scripts, CORS, and CI |
| Neo4j HTTP/Bolt | 7475/7688 | Deprecated | Remove from the active product profile |

Other live providers can be remote endpoints. Replay mode does not require a provider or
network call.

## Addressing

Native applications use host values from `.env`:

```text
Spring -> localhost:55432     PostgreSQL
Spring -> localhost:9000      S3-compatible storage
Spring -> localhost:8090      FastAPI renderer
Spring -> localhost:11434     Ollama, when LIVE is selected and configured
```

Containers use service DNS names:

```text
postgres:5432
minio:9000
docgen:8090
ollama:11434
```

Spring and FastAPI configuration must use one documented renderer port and one versioned
payload contract in native, container, CI, Linux, WSL, and Windows environments.

## Execution Modes

Runtime profiles select available dependencies; the request selects behavior.

| Attempt mode | Required runtime | Prohibited behavior |
| --- | --- | --- |
| `REPLAY` | PostgreSQL, object storage, versioned replay package | Live model call or implicit provider selection |
| `LIVE` | PostgreSQL, object storage, configured AI credentials/provider | Replay fallback after provider or validation failure |

Every attempt is persisted before execution. A missing dependency, timeout, or malformed
response records a failed attempt; it does not generate a successful-looking artifact.

## Development Profiles

The target command surface may expose these profiles after the migration is implemented:

```text
local-replay:
  postgres, minio; native Spring, FastAPI, canonical Angular

local-live:
  local-replay plus configured Ollama or remote provider credentials

local-full:
  containerized postgres, minio, Spring, FastAPI, canonical Angular
```

These names describe the target. Existing Compose and `Taskfile.yml` commands must be
validated and updated before they are documented as working release commands.

## Storage And Renderer Flow

```text
source upload
  -> Spring authorizes and registers SourceVersion
  -> bytes stored through the S3-compatible API
  -> extraction/index state persisted in PostgreSQL

approved export
  -> Spring resolves one approved OfferRevision and versioned templates
  -> FastAPI deterministically renders DOCX and XLSX
  -> Spring validates checksums and persists assets
  -> Spring creates the traceability manifest
  -> package becomes current only when all required assets validate
```

FastAPI does not read current business state to decide what to render. It receives a fully
resolved payload and returns rendering results to Spring.

## Health And Readiness

Target health checks must distinguish:

- process liveness;
- PostgreSQL connectivity and schema readiness;
- object-storage bucket readiness;
- renderer compatibility and readiness;
- live-provider availability as informational unless a live attempt is requested;
- replay-package availability when replay evidence is requested.

Frontend health must not be inferred only from a successful HTML response. Browser smoke
must also reject console errors, unhandled requests, and a blank route shell.

## Migration Checks

Before declaring the target topology complete:

1. Remove `frontend-crafted` from full Compose, CORS, scripts, CI, and release docs.
2. Remove Neo4j from active profiles and application configuration.
3. Align Spring and FastAPI ports, payloads, responses, health checks, and image checks.
4. Prove `REPLAY` runs with no live provider and `LIVE` failures never switch mode.
5. Prove native and container commands on Linux and WSL; keep paths and fixtures
   Windows-safe.
