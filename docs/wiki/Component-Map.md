# Component Map

## `apps/api-spring` — Spring Boot Offer Engine

```
apps/api-spring/
├── pom.xml
├── src/main/java/com/elcathon/offerengine/
│   ├── OfferEngineApplication.java
│   ├── common/dto/         # ArtifactDto, CreateRunRequest, DomainDto, ExportRequest,
│   │                       # ExportResponse, GateDto, RegisterResourceRequest,
│   │                       # RunDto, StreamDto
│   ├── common/SeedDataLoader.java
│   ├── config/             # CorsConfig, FastApiClientConfig, ObjectStorageConfig,
│   │                       # OpenApiConfig
│   ├── domain/
│   │   ├── controller/     # DomainController, StreamController
│   │   ├── model/          # Domain.java, Stream.java
│   │   └── repository/     # DomainRepository, StreamRepository
│   ├── run/
│   │   ├── controller/     # RunController
│   │   ├── model/          # Artifact.java, Gate.java, Resource.java, StreamRun.java
│   │   └── repository/     # ArtifactRepository, GateRepository, ResourceRepository,
│   │                       # StreamRunRepository
│   ├── export/
│   │   ├── controller/     # ExportController
│   │   └── FastApiClient.java
│   └── skill/FixtureSkillService.java
├── src/main/resources/
│   ├── application.yml
│   ├── application-local.yml
│   └── db/                 # Flyway migrations
└── src/test/
```

**Key files:**
- `DomainController.java` — CRUD for domains
- `StreamController.java` — CRUD for streams
- `RunController.java` — stream run lifecycle
- `ExportController.java` — kick-off document export via FastAPI
- `FixtureSkillService.java` — Phase 1 canned response skills
- `FastApiClient.java` — HTTP client to docgen
- `ObjectStorageConfig.java` — S3-compatible client config
- `SeedDataLoader.java` — fixture-based data seeding

---

## `apps/docgen-fastapi` — FastAPI Document Producer

```
apps/docgen-fastapi/
├── pyproject.toml
├── app/
│   ├── __init__.py
│   ├── main.py         # FastAPI app, /health, /produce endpoints
│   ├── models.py       # Pydantic request/response models
│   └── renderers/
│       ├── __init__.py
│       ├── docx_renderer.py
│       └── xlsx_renderer.py
└── tests/
```

**Key files:**
- `main.py` — app factory, route registration
- `models.py` — `ExportRequest`, `ExportResponse`, manifest schema
- `docx_renderer.py` — DOCX generation from resolved data
- `xlsx_renderer.py` — XLSX generation from resolved data

---

## `apps/frontend-vibe` — Angular PrimeNG Vibe

```
apps/frontend-vibe/
├── angular.json
├── package.json
├── src/app/
│   ├── app.component.ts
│   ├── app.config.ts
│   ├── app.routes.ts
│   ├── pages/
│   │   ├── stream-list/stream-list.component.ts
│   │   ├── stream-detail/stream-detail.component.ts
│   │   └── run-workspace/run-workspace.component.ts
│   └── services/
│       └── api.service.ts       # HTTP client to Spring Boot
```

**Key files:**
- `stream-list.component.ts` — browse domains and streams
- `stream-detail.component.ts` — stream config, skills, gates, version
- `run-workspace.component.ts` — interactive stream run workspace
- `api.service.ts` — Angular HTTP service for all API calls
- UI kit: PrimeNG with Catppuccin Mocha token preset

---

## `apps/frontend-crafted` — Angular SCSS Crafted

```
apps/frontend-crafted/
├── angular.json
├── package.json
├── src/app/
│   ├── app.component.ts
│   ├── app.config.ts
│   ├── app.routes.ts
│   ├── pages/
│   │   ├── stream-list/stream-list.component.ts
│   │   ├── stream-detail/stream-detail.component.ts
│   │   └── run-workspace/run-workspace.component.ts
│   └── services/
│       └── api.service.ts       # HTTP client to Spring Boot
```

**Key files:**
- Same page structure as vibe but with hand-crafted SCSS (no PrimeNG).
- Richer visual presentation for traces, calculations, gates.

---

## Packages

### `packages/theme-catppuccin`

```
packages/theme-catppuccin/
├── package.json
├── src/preset.ts            # PrimeNG token set for Catppuccin Mocha
└── node_modules/            # @primeuix/themes, @primeuix/utils
```

### `packages/shared-fixtures`

Planned. Will contain JSON/YAML contract fixtures shared between `api-spring` tests and frontend mocks.

---

## Infrastructure

```
infra/compose/
├── docker-compose.yml      # PostgreSQL, MinIO, optional Ollama & Neo4j
├── init-db.sql             # pgvector extension + schema creation
└── init-storage.sh         # MinIO bucket creation + policy
```

---

## Write Scope per Worktree Lane

| Lane | Scope | Writes |
|------|-------|--------|
| backend-core | `apps/api-spring/` | Java sources, pom.xml, Flyway migrations, configs |
| docgen-python | `apps/docgen-fastapi/` | Python sources, pyproject.toml, renderers |
| frontend-vibe | `apps/frontend-vibe/`, `packages/theme-catppuccin/` | Angular sources, PrimeNG preset |
| frontend-crafted | `apps/frontend-crafted/` | Angular sources, SCSS |
| shared-packages | `packages/`, `infra/compose/` | Fixture files, compose config, env, Taskfile |

Lane worktrees from: `docs/superpowers/plans/2026-07-08-elcathon-component-bootstrap.md`
