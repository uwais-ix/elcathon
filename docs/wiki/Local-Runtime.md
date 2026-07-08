# Local Runtime

## Model

Docker Compose runs stateful services; apps run natively for hot reload.

```text
Docker:
  postgres + pgvector (port 55432)
  minio (API :9000, console :9001)
  optional ollama (:11434)
  optional neo4j (HTTP :7475, Bolt :7688)

Native:
  Spring Boot API (:8080)
  FastAPI docgen (:8090)
  Angular vibe (:4200)
  Angular crafted (:4201)
```

## Ports

| Component | URL |
|-----------|-----|
| Spring API | `http://localhost:8080` |
| FastAPI docgen | `http://localhost:8090` |
| Angular vibe | `http://localhost:4200` |
| Angular crafted | `http://localhost:4201` |
| PostgreSQL | `localhost:55432` |
| MinIO API | `http://localhost:9000` |
| MinIO console | `http://localhost:9001` |
| Ollama | `http://localhost:11434` |
| Neo4j HTTP | `http://localhost:7475` |
| Neo4j Bolt | `bolt://localhost:7688` |

## Prerequisites

| Tool | Version | Notes |
|------|---------|-------|
| Java | 21 (Temurin) | `java -version` |
| Node | 22 | `node -v` |
| pnpm | 9+ | `pnpm -v` |
| Python | 3.12 | `python --version` |
| Docker | 24+ | `docker compose version` |
| Task | 3+ | `task --version` |

## Infrastructure

```bash
# Start core services (postgres + minio)
docker compose -f infra/compose/docker-compose.yml -p elcathon up -d postgres minio minio-init

# Start all services including optional (ollama + neo4j)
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
./mvnw test                      # Run tests
```

## Docgen

```bash
cd apps/docgen-fastapi

# First time: install dependencies
pip install -e ".[dev]"

# Run with hot reload (port 8090)
uvicorn app.main:app --reload --port 8090

# Run tests
python -m pytest

# Lint
ruff check .
```

## Frontend Vibe

```bash
cd apps/frontend-vibe

pnpm install          # First time only
pnpm start            # ng serve on port 4200
pnpm build            # Production build
```

## Frontend Crafted

```bash
cd apps/frontend-crafted

pnpm install          # First time only
pnpm start            # ng serve on port 4201
pnpm build            # Production build
```

## Taskfile Commands

The repo root contains a `Taskfile.yml` with cross-platform shortcuts:

```bash
task doctor           # Check all prerequisites
task env:init         # Initialise .env from .env.example

task infra:up         # Start core services (postgres, minio)
task infra:up:all     # Start all services including optional
task infra:down       # Stop all services
task infra:reset      # Nuke volumes and restart

task dev:spring       # Run Spring Boot
task dev:docgen       # Run FastAPI docgen
task dev:vibe         # Run Angular vibe
task dev:crafted      # Run Angular crafted

task dev              # Run all services in background

task test:spring      # Spring Boot tests
task test:docgen      # FastAPI tests
task test:vibe        # Angular vibe tests

task clean            # Clean all build artifacts
task urls             # Print all service URLs
```

## Environment

Copy `.env.example` → `.env` and customise:

```bash
cp .env.example .env
```

Key variables:

| Variable | Default | Purpose |
|----------|---------|---------|
| `POSTGRES_DB` | `elcathon` | Database name |
| `POSTGRES_PORT` | `55432` | PostgreSQL host port |
| `OBJECT_STORAGE_BUCKET` | `elcathon-local` | MinIO bucket |
| `SPRING_API_BASE_URL` | `http://localhost:8080` | Backend URL (frontend use) |
| `FASTAPI_BASE_URL` | `http://localhost:8090` | Docgen URL (backend use) |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:4200,http://localhost:4201` | CORS whitelist |
