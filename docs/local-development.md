# Local Development

## Prerequisites

| Tool | Required version |
|------|------------------|
| Java | 21 |
| Node.js and npm | 22 and npm 10+ |
| Python and uv | Python 3.12+ and current uv |
| Docker | Docker Engine/Desktop with Compose v2 |
| Task | 3+, optional |

Run `task doctor` to check the local toolchain.

## First Setup

From the repository root:

```bash
npm ci
task env:init
task infra:up
```

`task infra:up` starts PostgreSQL, MinIO, and the one-shot private-bucket initializer. It does
not start an AI provider or application process.

## Native Development

Start these commands in separate terminals:

```bash
task dev:spring
task dev:docgen
task dev:frontend
```

`task dev:spring` loads `.env` before starting Maven. Equivalent manual commands are:

```bash
set -a
. ./.env
set +a
cd apps/api-spring && ./mvnw spring-boot:run
```

```bash
cd apps/docgen-fastapi
uv sync --group dev
uv run uvicorn app.main:app --reload --port 8090
```

```bash
npm run start --workspace=@elcathon/frontend-vibe
```

## URLs

| Service | Local address |
|---------|---------------|
| Angular | `http://localhost:4200` |
| Spring API | `http://localhost:8080` |
| Spring health | `http://localhost:8080/actuator/health` |
| Spring OpenAPI | `http://localhost:8080/v3/api-docs` |
| Renderer health | `http://localhost:8090/health` |
| PostgreSQL | `localhost:55432` |
| MinIO API | `http://localhost:9000` |
| MinIO console | `http://localhost:9001` |

`POST /v1/render` is an internal Spring-to-renderer contract, not a browser API.

## Full Stack Compose

```bash
task infra:up:full
task infra:logs:full
task infra:down:full
```

Spring waits for healthy PostgreSQL, MinIO, and renderer containers. Angular waits for the
Spring health check. The full topology exposes only the canonical UI on port 4200.

## Checks

```bash
npm run api:generate    # intentionally update the generated client
npm run api:check       # fail if generated client output is stale
npm run test:backend
npm run test:renderer   # includes 90% line and 80% branch thresholds
npm run test:frontend
npm run build
npm run infra:check
npm run verify
```

`npm run verify` runs generated-client, backend, renderer, frontend, build, Compose, and the full
Playwright release suite. It starts PostgreSQL and MinIO; Playwright starts the application
processes declared by its web-server configuration. Install Chromium once before the first run:

```bash
npx playwright install chromium
npm run verify
```

## Environment

`.env.example` uses the exact Spring property environment names. The important values are:

| Variable | Default |
|----------|---------|
| `SPRING_DATASOURCE_URL` | `jdbc:postgresql://localhost:55432/elcathon` |
| `APP_OBJECT_STORAGE_ENDPOINT` | `http://localhost:9000` |
| `APP_OBJECT_STORAGE_BUCKET` | `elcathon-local` |
| `APP_OBJECT_STORAGE_PATH_STYLE_ACCESS` | `true` |
| `APP_FASTAPI_BASE_URL` | `http://localhost:8090` |
| `APP_CORS_ALLOWED_ORIGINS` | `http://localhost:4200` |

Do not commit `.env` or real credentials.

## Reset And Fixtures

`task infra:reset` deletes only the named Elcathon PostgreSQL and MinIO volumes, then recreates
them. The local source corpus remains ignored; curate derived fixtures with Windows-safe file
names before committing them.
