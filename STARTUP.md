# Starting Elcathon

End-to-end startup guide for the Elcathon offer operating system MVP.

---

## Prerequisites

| Tool | Version | Check |
|------|---------|-------|
| Java | 21+ | `java --version` |
| Node.js | 22+ | `node --version` |
| npm | 10+ | `npm --version` |
| Python | 3.12+ | `python3 --version` |
| pip/uv | latest | `uv --version` |
| Docker | 24+ | `docker --version` |
| Docker Compose | 2.24+ | `docker compose version` |
| k6 (optional) | latest | `k6 version` |

---

## Quick Start

```bash
# 1. Start infrastructure (PostgreSQL + MinIO)
docker compose -f infra/compose/docker-compose.yml up -d

# 2. Start the backend
cd apps/api-spring && ./mvnw spring-boot:run -q &
cd ../..

# 3. Start a frontend
cd apps/frontend-vibe && npm install && npx ng serve
```

Then open **http://localhost:4200**.

---

## Services

### Infrastructure (Docker Compose)

| Service | Host Port | URL | Start | Verify |
|---------|-----------|-----|-------|--------|
| PostgreSQL (pgvector) | 55432 | `jdbc:postgresql://localhost:55432/elcathon` | `docker compose up -d postgres` | `pg_isready -h localhost -p 55432` |
| MinIO API | 9000 | http://localhost:9000 | `docker compose up -d minio` | `curl http://localhost:9000/minio/health/live` |
| MinIO Console | 9001 | http://localhost:9001 | (same) | Open in browser |
| Ollama (optional) | 11434 | http://localhost:11434 | `docker compose --profile optional up -d ollama` | `curl http://localhost:11434/api/tags` |
| Neo4j HTTP | 7475 | http://localhost:7475 | `docker compose --profile optional up -d neo4j` | Open in browser |
| Neo4j Bolt | 7688 | `bolt://localhost:7688` | (same) | `cypher-shell -u neo4j -p elcathon_dev` |

Compose file: `infra/compose/docker-compose.yml`

MinIO credentials: `minioadmin` / `minioadmin` (configurable via `.env`)

### Applications (Native)

| App | Port | URL | Start Command | Verify |
|-----|------|-----|---------------|--------|
| Spring Boot API | 8080 | http://localhost:8080 | `cd apps/api-spring && ./mvnw spring-boot:run` | `curl http://localhost:8080/api/domains` |
| FastAPI Docgen | 8090 | http://localhost:8090 | `cd apps/docgen-fastapi && uv run uvicorn app.main:app --reload --port 8090` | `curl http://localhost:8090/health` |
| Frontend Vibe | 4200 | http://localhost:4200 | `cd apps/frontend-vibe && npm install && npx ng serve` | Open in browser |
| Frontend Crafted | 4201 | http://localhost:4201 | `cd apps/frontend-crafted && npm install && npx ng serve` | Open in browser |

---

## Environment Setup

### 1. Clone and prepare

```bash
git clone <repo-url> elcathon
cd elcathon
```

### 2. Infrastructure

```bash
docker compose -f infra/compose/docker-compose.yml up -d
```

This starts PostgreSQL (with pgvector) and MinIO (with automatic bucket initialisation). The `minio-init` container creates the `elcathon-local` bucket on first run.

### 3. Backend (Spring Boot)

```bash
cd apps/api-spring
./mvnw spring-boot:run -q
```

The backend auto-runs Flyway migrations (`V1__init_schema.sql`, `V2__admin_schema.sql`, `V3__calculation_schema.sql`) and seeds initial domain/stream data on startup.

Verify with:

```bash
curl http://localhost:8080/api/domains
# → [{"key":"light","name":"Light Maintenance","description":"..."}]
```

### 4. Document Producer (FastAPI)

```bash
cd apps/docgen-fastapi
uv sync           # create virtualenv + install deps
uv run uvicorn app.main:app --reload --port 8090
```

Verify:

```bash
curl http://localhost:8090/health
# → {"status":"ok"}
```

### 5. Frontends

**Vibe (PrimeNG MVP):**

```bash
cd apps/frontend-vibe
npm install
npx ng serve
```

**Crafted (polished demo):**

```bash
cd apps/frontend-crafted
npm install
npx ng serve
```

Both frontends proxy `/api/*` requests to `localhost:8080` via `proxy.conf.json`.

---

## Full Stack (Docker)

```bash
# Build and start everything
docker compose -f infra/compose/docker-compose.full.yml up -d --build

# Check all services are healthy
docker compose -f infra/compose/docker-compose.full.yml ps

# View logs
docker compose -f infra/compose/docker-compose.full.yml logs -f

# Stop everything
docker compose -f infra/compose/docker-compose.full.yml down

# Reset (removes volumes)
docker compose -f infra/compose/docker-compose.full.yml down -v
```

The full stack compose file extends the infrastructure compose and adds:

- **api-spring**: Spring Boot app (container name: `elcathon-api-spring`)
- **docgen**: FastAPI app (container name: `elcathon-docgen`)
- **frontend-vibe**: Nginx-served Angular app (container name: `elcathon-frontend-vibe`)
- **frontend-crafted**: Nginx-served Angular app (container name: `elcathon-frontend-crafted`)

---

## Testing

### Backend Tests

```bash
cd apps/api-spring && ./mvnw test
```

Unit and integration tests for Spring Boot controllers, services, repositories, and the calculation engine.

### FastAPI Tests

```bash
cd apps/docgen-fastapi && uv sync --extra dev && uv run pytest
```

Tests for the document producer API, renderers, and payload handling.

### E2E Tests (Playwright)

```bash
# Start backend + frontend first, then:
cd tests/e2e && npm install && npx playwright install chromium && npx playwright test
```

Specs:

| Spec | Description |
|------|-------------|
| `api-smoke.spec.ts` | Backend API smoke tests |
| `frontend-vibe-smoke.spec.ts` | Vibe frontend navigation flow |
| `frontend-crafted-smoke.spec.ts` | Crafted frontend navigation flow |

### Load Tests (k6)

```bash
cd tests/load && npm install
```

| Command | Scenario | Rate |
|---------|----------|------|
| `npm run test:smoke` | 1 VU, 30s | Sanity check |
| `npm run test:load` | 10 VU, 3m | Average load |
| `npm run test:stress` | 50 VU, 5m | Peak traffic |
| `npm run test:spike` | 100 VU, 30s | Burst traffic |
| `npm run test:soak` | 20 VU, 30m | Endurance |

---

## Project Structure

```
elcathon/
├── apps/
│   ├── api-spring/              # Spring Boot 3.3.5 Offer Engine (Java 21)
│   │   ├── src/main/java/com/elcathon/offerengine/
│   │   │   ├── admin/           # Admin controllers, entities, services
│   │   │   ├── calculation/     # Calculator engine, formula parser
│   │   │   ├── common/          # DTOs, seed data, error handling
│   │   │   ├── config/          # Spring config, OpenAPI, WebSocket, CORS
│   │   │   ├── domain/          # Domain & stream entities
│   │   │   ├── document/        # Document viewer backend
│   │   │   ├── export/          # Export orchestration + FastAPI client
│   │   │   ├── integration/     # System integration hub
│   │   │   ├── run/             # Stream run entities
│   │   │   ├── skill/           # AI/fixture skill services
│   │   │   └── websocket/       # WebSocket handlers
│   │   └── src/main/resources/
│   │       ├── application.yml      # Main config
│   │       ├── application-local.yml# Local dev profile
│   │       ├── application-ai.yml   # AI profile (Ollama)
│   │       └── db/migration/        # Flyway migrations (V1-V3)
│   ├── docgen-fastapi/          # FastAPI document renderer (Python 3.12)
│   │   ├── app/
│   │   │   ├── main.py          # FastAPI app with /health, /produce
│   │   │   ├── models.py        # Request/response models
│   │   │   └── renderers/       # XLSX renderer, DOCX later
│   │   └── tests/               # Pytest suite
│   ├── frontend-vibe/           # Angular 21 + PrimeNG + Catppuccin
│   └── frontend-crafted/        # Angular 21 + custom SCSS
├── packages/
│   ├── theme-catppuccin/        # PrimeNG Catppuccin token preset
│   ├── api-client/              # Generated TypeScript API client
│   └── shared-fixtures/         # JSON contract fixtures
├── infra/
│   ├── compose/
│   │   ├── docker-compose.yml       # Infrastructure (PG + MinIO + optional)
│   │   ├── docker-compose.full.yml  # Full stack (infra + apps)
│   │   ├── init-db.sql              # pgvector extension + schema
│   │   └── init-storage.sh          # MinIO bucket init
│   └── k8s/                     # Kubernetes manifests (Kustomize)
├── tests/
│   ├── e2e/                     # Playwright E2E tests
│   └── load/                    # k6 load tests
├── docs/
│   ├── wiki/                    # Wiki source (synced to GitHub Wiki)
│   ├── adr/                     # Architecture Decision Records (14)
│   ├── architecture.md
│   ├── runtime-topology.md
│   └── local-development.md
├── scripts/
│   └── sync_wiki.py             # Wiki sync script
└── .env.example                 # Environment variable template
```

---

## API Endpoints

### Public Endpoints

| Group | Base Path | Endpoints |
|-------|-----------|-----------|
| Streams | `/api/streams` | `GET /`, `GET /{key}` |
| Domains | `/api/domains` | `GET /`, `GET /{key}` |
| Runs | `/api/runs` | `POST /`, `GET /{id}`, `POST /{id}/resources`, `GET /{id}/artifacts`, `GET /{id}/gates`, `GET /{id}/calculations`, `POST /{id}/analyze`, `POST /{id}/export` |
| Calculations | `/api/calculations` | CRUD graphs/nodes, `POST /evaluate/{graphId}`, `POST /formula/evaluate` |
| Documents | `/api/documents` | `GET /{resourceId}`, `GET /{resourceId}/content`, `POST /{resourceId}/analyze-cell`, `POST /{resourceId}/evaluate-formula` |
| Config | `/api/config/document-viewer` | `GET /`, `PUT /` |

### Admin Endpoints

| Group | Base Path | Endpoints |
|-------|-----------|-----------|
| Users | `/api/admin/users` | `GET /`, `GET /{id}`, `POST /`, `PUT /{id}`, `DELETE /{id}`, `GET /search` |
| Domains | `/api/admin/domains` | `GET /`, `POST /`, `PUT /{key}`, `DELETE /{key}` |
| Streams | `/api/admin/streams` | `GET /`, `POST /`, `PUT /{key}`, `DELETE /{key}`, `GET /{key}/versions` |
| Audit | `/api/admin/audit` | `GET /` (paginated, filterable), `GET /{id}`, `GET /entity/{type}/{id}` |
| Feedback | `/api/admin/feedback` | `GET /`, `POST /`, `GET /stats/{artifactId}`, `GET /runs/{runId}` |
| Suggestions | `/api/admin/suggestions` | `GET /runs/{runId}`, `POST /{id}/accept`, `POST /{id}/dismiss`, `POST /generate/{runId}` |
| Training | `/api/admin/training` | `GET /`, `POST /`, `GET /skills`, `PUT /{id}/status` |
| Dashboard | `/api/admin/dashboard` | `GET /summary`, `GET /timeline`, `GET /popular-streams`, `GET /recent-activity`, `GET /feedback-trends` |

### WebSocket

| Path | Protocol | Topics |
|------|----------|--------|
| `/ws` | STOMP over SockJS | `/topic/runs/{id}/status`, `/topic/dashboard/metrics` |

### API Docs

| Path | Description |
|------|-------------|
| `/v3/api-docs` | OpenAPI 3.0 specification (JSON) |
| `/swagger-ui.html` | Swagger UI (try-it-out enabled) |
| `/actuator/health` | Spring Boot health check |

---

## Frontend Routes

### Frontend Vibe (port 4200)

| Route | Page | Description |
|-------|------|-------------|
| `/` | StreamList | Browse offer streams |
| `/stream/:key` | StreamDetail | Stream details + new run |
| `/runs/:id` | RunWorkspace | Upload, artifacts, gates, export |
| `/document-viewer/:id` | DocumentViewer | AI-powered document viewer |
| `/admin` | AdminDashboard | Redirect to dashboard |
| `/admin/dashboard` | RealtimeDashboard | Live metrics + WebSocket |
| `/admin/analytics` | AnalyticsPage | Analytics dashboard |
| `/admin/users` | UserList | User management |
| `/admin/users/:id` | UserDetail | Edit user |
| `/admin/domains` | DomainList | Domain CRUD |
| `/admin/streams` | StreamList | Stream CRUD + versions |
| `/admin/audit` | AuditLog | Audit trail viewer |
| `/admin/feedback` | FeedbackViewer | Feedback overview |
| `/admin/training` | TrainingData | Training data management |
| `/admin/blueprints` | BlueprintList | Visual scripting |
| `/admin/blueprints/:id` | BlueprintEditor | Edit blueprint |
| `/admin/graph` | GraphViewer | Interactive graphs |
| `/admin/flows` | FlowDashboard | Process flow diagrams |
| `/admin/flows/stream/:key` | StreamExecutionFlow | Stream flow diagram |
| `/admin/flows/run/:id` | RunDetailFlow | Run detail flow |
| `/admin/flows/architecture` | SystemArchitectureFlow | System architecture |
| `/admin/flows/pipeline` | PipelineFlow | Pipeline flow |
| `/admin/flows/training` | TrainingFlow | Training flow |
| `/admin/document-config` | DocConfig | Document viewer config |
| `/dev/responsive` | ResponsiveTest | Responsive design test |

### Frontend Crafted (port 4201)

| Route | Page |
|-------|------|
| `/` | StreamList |
| `/stream/:key` | StreamDetail |
| `/runs/:id` | RunWorkspace |
| `/admin` | AdminDashboard |
| `/admin/users` | AdminUserList |
| `/admin/users/:id` | AdminUserDetail |
| `/admin/audit` | AdminAuditLog |
| `/admin/feedback` | AdminFeedback |

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `POSTGRES_DB` | `elcathon` | Database name |
| `POSTGRES_USER` | `elcathon` | Database user |
| `POSTGRES_PASSWORD` | `elcathon_dev` | Database password |
| `POSTGRES_PORT` | `55432` | PostgreSQL host port |
| `JDBC_DATABASE_URL` | `jdbc:postgresql://localhost:55432/elcathon` | JDBC URL |
| `DATABASE_URL` | `postgresql://elcathon:elcathon_dev@localhost:55432/elcathon` | PSQL URL |
| `OBJECT_STORAGE_ENDPOINT` | `http://localhost:9000` | S3-compatible endpoint |
| `OBJECT_STORAGE_REGION` | `us-east-1` | S3 region |
| `OBJECT_STORAGE_BUCKET` | `elcathon-local` | MinIO bucket |
| `OBJECT_STORAGE_ACCESS_KEY` | `minioadmin` | S3 access key |
| `OBJECT_STORAGE_SECRET_KEY` | `minioadmin` | S3 secret key |
| `OBJECT_STORAGE_FORCE_PATH_STYLE` | `true` | Path-style addressing |
| `FASTAPI_BASE_URL` | `http://localhost:8090` | Document producer URL |
| `SPRING_API_BASE_URL` | `http://localhost:8080` | Backend API URL |
| `AI_PROVIDER` | `fixture` | AI backend: `fixture`, `ollama`, or `openai` |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Ollama endpoint |
| `OLLAMA_CHAT_MODEL` | `llama3.2` | Ollama model |
| `OPENAI_API_KEY` | (none) | OpenAI API key |
| `OPENAI_CHAT_MODEL` | `gpt-4o-mini` | OpenAI model |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:4200,http://localhost:4201` | Allowed CORS origins |
| `MINIO_ROOT_USER` | `minioadmin` | MinIO admin user |
| `MINIO_ROOT_PASSWORD` | `minioadmin` | MinIO admin password |
| `NEO4J_USER` | `neo4j` | Neo4j user |
| `NEO4J_PASSWORD` | `elcathon_dev` | Neo4j password |
| `NEO4J_HTTP_PORT` | `7475` | Neo4j HTTP host port |
| `NEO4J_BOLT_PORT` | `7688` | Neo4j Bolt host port |

Copy `.env.example` to `.env` to customise:

```bash
cp .env.example .env
```

Use the `local` Spring profile for verbose SQL logging:

```bash
cd apps/api-spring && ./mvnw spring-boot:run -Dspring-boot.run.profiles=local
```

---

## Architecture

```mermaid
flowchart TD
    V[Frontend Vibe<br/>:4200] -->|/api/* proxy| API[Spring Boot API<br/>:8080]
    C[Frontend Crafted<br/>:4201] -->|/api/* proxy| API
    API --> PG[(PostgreSQL<br/>pgvector :55432)]
    API --> MO[(MinIO S3<br/>:9000)]
    API --> DOC[FastAPI Docgen<br/>:8090]
    API --> WS[WebSocket STOMP<br/>/ws]
    API --> AI[Spring AI<br/>Ollama / OpenAI / Fixture]
    API -.-> NEO[(Neo4j<br/>:7475/:7688)]
    V --> WS
    DOC --> MO
    PG -->|pgvector| EMB[Embeddings]

    style V fill:#89b4fa,stroke:#1e1e2e
    style C fill:#a6e3a1,stroke:#1e1e2e
    style API fill:#f9e2af,stroke:#1e1e2e
    style DOC fill:#f5c2e7,stroke:#1e1e2e
    style PG fill:#94e2d5,stroke:#1e1e2e
    style MO fill:#89dceb,stroke:#1e1e2e
```

### Data Flow

```
Browser ──► Angular ──► proxy.conf.json ──► Spring Boot
                                                │
                  ┌──────────────────────────────┤
                  ▼                              ▼
           PostgreSQL (domains, streams,    MinIO (files, exports)
           runs, artifacts, calculations,
           gates, audit, feedback)

                  ▼
           FastAPI (document generation)
                  │
                  ▼
               MinIO (generated XLSX/docs)

                  ▼  (optional)
              Ollama / OpenAI (AI skills)
                  │
                  ▼  (optional)
              Neo4j (read projection)
```

### Key Rules

- **Browser → Spring Boot only.** No direct browser access to FastAPI, MinIO, PostgreSQL, or AI services.
- **FastAPI is internal.** Called by Spring Boot only; generates XLSX/DOCX/PDF from resolved render payloads.
- **AI provider is pluggable.** Default `fixture` returns deterministic data; switch to `ollama` or `openai` via `AI_PROVIDER`.
- **No gateway in Phase 1.** Angular proxies `/api/*` directly to Spring Boot.

---

## Development Profiles

Spring Boot supports these `spring-boot.run.profiles`:

| Profile | Description |
|---------|-------------|
| (default) | Production config: `ddl-auto: validate`, no SQL logging |
| `local` | Dev config: `show-sql: true`, DEBUG logging for `com.elcathon` |
| `ai` | Enables Ollama/OpenAI provider over fixture |

---

## Useful Commands

```bash
# === Infrastructure ===
docker compose -f infra/compose/docker-compose.yml up -d          # Start deps
docker compose -f infra/compose/docker-compose.yml down            # Stop deps
docker compose -f infra/compose/docker-compose.full.yml up -d --build  # Full stack

# === Development ===
cd apps/api-spring && ./mvnw spring-boot:run -q                                # Backend (quiet)
cd apps/api-spring && ./mvnw spring-boot:run -Dspring-boot.run.profiles=local  # Backend (verbose)
cd apps/docgen-fastapi && uv run uvicorn app.main:app --reload --port 8090     # Docgen
cd apps/frontend-vibe && npm install && npx ng serve                            # Vibe
cd apps/frontend-crafted && npm install && npx ng serve                         # Crafted

# === Testing ===
cd apps/api-spring && ./mvnw test                          # Backend tests
cd apps/docgen-fastapi && uv run pytest                    # FastAPI tests
cd tests/e2e && npx playwright test                        # E2E tests
cd tests/load && npm run test:smoke                        # Load test (smoke)

# === Database ===
docker compose -f infra/compose/docker-compose.yml exec postgres psql -U elcathon -d elcathon  # PSQL shell

# === MinIO ===
docker compose -f infra/compose/docker-compose.yml exec minio mc ls local/elcathon-local      # List objects

# === Documentation ===
python scripts/sync_wiki.py                                # Sync wiki to GitHub Wiki

# === GitNexus ===
gitnexus analyze --name elcathon --index-only /home/uwaisix/elcathon  # Index codebase
gitnexus status                                                       # Check index status
gitnexus detect-changes --scope all                                   # Detect affected flows
```

---

## Troubleshooting

| Symptom | Likely Cause | Fix |
|---------|-------------|-----|
| Backend can't connect to PostgreSQL | Docker not running, or port wrong | `docker compose -f infra/compose/docker-compose.yml up -d postgres` |
| `org.postgresql.util.PSQLException: Connection refused` | PostgreSQL not ready yet | Wait 10s for healthcheck, or check `docker compose ps` |
| Frontend can't reach API | CORS or proxy issue | Ensure backend is on 8080; proxy.conf.json targets `localhost:8080` |
| `@primeng/themes` not found | npm install incomplete | `cd apps/frontend-vibe && npm install @primeng/themes` |
| `vendorChunk` / Angular build error | Deprecated angular.json config | Update angular.json to Angular 21 standards |
| WebSocket not connecting | Backend not running, or wrong endpoint | Start backend; WS uses STOMP over SockJS at `/ws` |
| `FlywayException: Validate failed` | Schema mismatch | `docker compose -f infra/compose/docker-compose.yml down -v && docker compose up -d` to reset |
| MinIO upload fails | Bucket not created | Check `docker compose logs minio-init` for errors |
| Tests failing with 500 | No seed data | Backend auto-seeds domains/streams on startup |
| `k6 not found` | k6 not installed | Install from https://k6.io/docs/getting-started/installation/ |
| `uv: command not found` | uv not installed | `pip install uv` or `curl -LsSf https://astral.sh/uv/install.sh \| sh` |
| FastAPI import error | Dependencies not installed | `cd apps/docgen-fastapi && uv sync` |

---

## Next Steps

1. **Explore the API**: Open http://localhost:8080/swagger-ui.html after starting the backend
2. **Browse streams**: Open http://localhost:4200 and view seed offer streams
3. **Create a run**: Select a stream and POST to `/api/runs` with a `streamKey`
4. **View artifacts**: After creating a run, GET `/api/runs/{id}/artifacts`
5. **Check wiki**: Read `docs/wiki/Home.md` for the full user guide
6. **Read ADRs**: `docs/adr/` contains all architecture decisions (14 records)
