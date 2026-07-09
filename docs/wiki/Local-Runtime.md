# Local Runtime

Docker Compose runs stateful services; apps run natively for hot reload.

## Prerequisites

| Tool | Version | Check |
|------|---------|-------|
| Java | 21 (Temurin) | `java -version` |
| Node | 22 | `node -v` |
| npm or pnpm | 9+ (pnpm), 10+ (npm) | `pnpm -v` or `npm -v` |
| Python | 3.12 | `python --version` |
| Docker | 24+ | `docker compose version` |
| Task | 3+ | `task --version` |

## Ports

| Component | URL | Notes |
|-----------|-----|-------|
| Spring Boot API | `http://localhost:8080` | Main backend |
| Spring Boot Actuator | `http://localhost:8080/actuator/health` | Health check |
| Swagger UI | `http://localhost:8080/swagger-ui.html` | OpenAPI docs |
| FastAPI Docgen | `http://localhost:8090` | Document renderer |
| FastAPI Health | `http://localhost:8090/health` | Health check |
| Frontend Vibe | `http://localhost:4200` | Angular + PrimeNG |
| Frontend Crafted | `http://localhost:4201` | Angular + SCSS |
| PostgreSQL | `localhost:55432` | Main database (pgvector) |
| MinIO API | `http://localhost:9000` | S3-compatible storage |
| MinIO Console | `http://localhost:9001` | Web admin UI |
| Ollama | `http://localhost:11434` | Optional local AI |
| Neo4j HTTP | `http://localhost:7475` | Optional graph DB |
| Neo4j Bolt | `bolt://localhost:7688` | Optional Bolt protocol |

## Infrastructure Services

```bash
# Start core (PostgreSQL + MinIO)
docker compose -f infra/compose/docker-compose.yml -p elcathon up -d postgres minio minio-init

# Start all including optional services (Ollama + Neo4j)
docker compose -f infra/compose/docker-compose.yml -p elcathon --profile optional up -d

# Stop all
docker compose -f infra/compose/docker-compose.yml -p elcathon down

# Reset (nuke volumes, start fresh)
docker compose -f infra/compose/docker-compose.yml -p elcathon down -v
docker compose -f infra/compose/docker-compose.yml -p elcathon up -d postgres minio minio-init
```

## Backend

```bash
cd apps/api-spring
./mvnw spring-boot:run          # Run with hot reload (port 8080)
./mvnw test                      # Run 40 unit tests
./mvnw verify -B                 # Full build + tests
```

## Docgen

```bash
cd apps/docgen-fastapi

# First time: install dependencies
pip install -e ".[dev]"

# Run with hot reload (port 8090)
uv run uvicorn app.main:app --reload --port 8090

# Run 35 tests
python -m pytest

# Lint
ruff check .
```

## Frontend Vibe

```bash
cd apps/frontend-vibe
npm install                               # First time only
npx ng serve                              # Dev server on port 4200
npx ng build --configuration production   # Production build
```

## Frontend Crafted

```bash
cd apps/frontend-crafted
npm install                               # First time only
npx ng serve --port 4201                  # Dev server on port 4201
npx ng build                              # Production build
```

## Full Stack with Docker

```bash
# Build and run everything in Docker
docker compose -f infra/compose/docker-compose.full.yml up -d --build

# View logs
docker compose -f infra/compose/docker-compose.full.yml logs -f

# Stop full stack
docker compose -f infra/compose/docker-compose.full.yml down
```

## E2E Tests

```bash
cd tests/e2e
npx playwright install       # First time: install browser binaries
npx playwright test           # Run 15+ smoke tests
```

## Taskfile Commands

All commands available via `task` from the repo root:

```bash
task doctor           # Check prerequisites
task env:init         # Init .env from .env.example
task infra:up         # Start core services (postgres, minio)
task infra:up:all     # Start all services including optional
task infra:down       # Stop all services
task infra:reset      # Nuke volumes and restart
task infra:up:full    # Start full Docker stack with all apps
task infra:down:full  # Stop full Docker stack
task infra:logs:full  # View full stack logs
task dev:spring       # Run Spring Boot (:8080)
task dev:docgen       # Run FastAPI docgen (:8090)
task dev:vibe         # Run Angular vibe (:4200)
task dev:crafted      # Run Angular crafted (:4201)
task dev              # Run all services in background
task test:spring      # Spring Boot tests
task test:docgen      # FastAPI tests
task test:vibe        # Angular vibe tests
task test:e2e         # Playwright E2E tests
task test:all         # Spring + docgen tests
task clean            # Clean all build artifacts
task urls             # Print all service URLs
```

## Environment Variables

Copy `.env.example` → `.env` and customize:

```bash
cp .env.example .env
```

| Variable | Default | Purpose |
|----------|---------|---------|
| `APP_ENV` | `local` | Environment name |
| `POSTGRES_DB` | `elcathon` | Database name |
| `POSTGRES_USER` | `elcathon` | Database user |
| `POSTGRES_PASSWORD` | `elcathon_dev` | Database password |
| `POSTGRES_PORT` | `55432` | PostgreSQL host port |
| `JDBC_DATABASE_URL` | `jdbc:postgresql://localhost:55432/elcathon` | Spring JDBC URL |
| `OBJECT_STORAGE_ENDPOINT` | `http://localhost:9000` | S3 endpoint |
| `OBJECT_STORAGE_BUCKET` | `elcathon-local` | MinIO bucket name |
| `OBJECT_STORAGE_ACCESS_KEY` | `minioadmin` | S3 access key |
| `OBJECT_STORAGE_SECRET_KEY` | `minioadmin` | S3 secret key |
| `OBJECT_STORAGE_FORCE_PATH_STYLE` | `true` | Path-style S3 access |
| `MINIO_API_PORT` | `9000` | MinIO API port |
| `MINIO_CONSOLE_PORT` | `9001` | MinIO console port |
| `SPRING_API_BASE_URL` | `http://localhost:8080` | Backend URL |
| `FASTAPI_BASE_URL` | `http://localhost:8090` | Docgen URL |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:4200,http://localhost:4201` | CORS origins |
| `AI_PROVIDER` | `fixture` | AI provider: ollama, openai, or fixture |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Ollama endpoint |
| `OPENAI_API_KEY` | — | OpenAI API key |
| `NEO4J_URI` | `bolt://localhost:7688` | Neo4j connection |
| `NEO4J_PASSWORD` | `elcathon_dev` | Neo4j password |
