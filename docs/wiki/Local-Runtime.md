# Local Runtime

The default development topology runs PostgreSQL and MinIO in Docker while Spring, FastAPI, and
Angular run natively for hot reload. It uses one frontend and no graph database.

## Prerequisites

Java 21, Node 22 with npm 10+, Python 3.12 with uv, Docker Compose v2, and optionally Task 3.

## Start

```bash
npm ci
task env:init
task infra:up
```

In separate terminals:

```bash
task dev:spring
task dev:docgen
task dev:frontend
```

| Component | Address |
|-----------|---------|
| Angular | `http://localhost:4200` |
| Spring API | `http://localhost:8080` |
| Renderer health | `http://localhost:8090/health` |
| PostgreSQL | `localhost:55432` |
| MinIO API | `http://localhost:9000` |
| MinIO console | `http://localhost:9001` |

Spring is the only browser-facing business API. `POST /v1/render` on port 8090 is internal.

## Full Stack

```bash
task infra:up:full
task infra:logs:full
task infra:down:full
```

The full Compose stack contains PostgreSQL, MinIO and its bucket initializer, Spring, FastAPI,
and the canonical Angular app. Health dependencies gate startup in that order.

## Verification

```bash
npm run contracts:check
npm run api:check
npm run test:backend
npm run test:renderer
npm run lint --workspace=@elcathon/frontend-vibe
npm run test:coverage --workspace=@elcathon/frontend-vibe
npm run build
npm run infra:check
npm run verify
```

`npm run verify` starts PostgreSQL and MinIO and runs the complete Playwright API and browser
release suite. The E2E profile applies Flyway to real PostgreSQL/pgvector and reports retrieval and
object-storage diagnostics. Install its browser once:

```bash
npx playwright install chromium
npm run test:e2e
```

## Environment

Copy `.env.example` to `.env`. Native Spring development loads it through `task dev:spring`.
The Spring-facing names are `SPRING_DATASOURCE_*`, `APP_OBJECT_STORAGE_*`,
`APP_FASTAPI_BASE_URL`, and `APP_CORS_ALLOWED_ORIGINS`. Keep the renderer at port 8090 and the
single browser origin at `http://localhost:4200`.

`task infra:reset` removes only the named Elcathon PostgreSQL and MinIO volumes.
