# Local Development

## Runtime Model

Use Docker Compose for stateful dependencies and native hot reload for apps.

This is the default because it works better across Linux, WSL, and Windows than bind-mounting all app source into containers.

## Prerequisites

- Git
- Docker or Docker Desktop
- Java 21
- Maven wrapper from `apps/api-spring`
- Node.js compatible with Angular 21
- pnpm
- Python 3.12+ or `uv`
- Task, optional but recommended

## Target Commands

The scaffold phase should add `Taskfile.yml` with:

```bash
task doctor
task env:init
task infra:up
task infra:up:all
task infra:down
task infra:reset
task logs
task dev
task dev:spring
task dev:docgen
task dev:vibe
task dev:crafted
task db:migrate
task object-storage:init
task test
task ci
task clean
task urls
```

## Manual Commands Before Taskfile Exists

Infrastructure:

```bash
cp .env.example .env
docker compose -f infra/compose/docker-compose.yml up -d postgres minio
```

Spring:

```bash
cd apps/api-spring
./mvnw spring-boot:run
```

FastAPI:

```bash
cd apps/docgen-fastapi
uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8090
```

Angular vibe:

```bash
cd apps/frontend-vibe
pnpm start -- --host 0.0.0.0 --port 4200
```

Angular crafted:

```bash
cd apps/frontend-crafted
pnpm start -- --host 0.0.0.0 --port 4201
```

## URLs

```text
Spring API              http://localhost:8080
FastAPI docgen          http://localhost:8090
Angular vibe            http://localhost:4200
Angular crafted         http://localhost:4201
PostgreSQL              localhost:55432
Object storage API      http://localhost:9000
Object storage console  http://localhost:9001
Ollama optional         http://localhost:11434
Neo4j optional HTTP     http://localhost:7475
Neo4j optional Bolt     bolt://localhost:7688
```

Storage workflow note:

- FastAPI renders documents and returns bytes/manifest/checksum to Spring Boot.
- Spring is responsible for storage reference persistence, checksum validation, and presigned URL generation.
- Browser access to object storage is restricted to short-lived presigned URLs.

## Reset Policy

`task infra:reset` will be destructive once implemented. It should remove only named project volumes, never user-wide Docker volumes.

## Source Corpus Policy

The existing local source corpus is ignored. Do not run app services against committed paths containing `|`. Curate fixtures into Windows-safe names before committing.
