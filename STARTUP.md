# Starting Elcathon

Elcathon runs one Angular product UI, one Spring offer engine, one internal FastAPI renderer,
PostgreSQL with pgvector, and S3-compatible object storage. The browser calls Spring only.

## Prerequisites

| Tool | Supported version |
| --- | --- |
| Java | 21+ |
| Node.js | 22+ |
| npm | 10+ |
| Python | 3.12+ |
| uv | Current stable |
| Docker with Compose | Docker 24+ / Compose 2.24+ |

Install the repository dependencies once:

```bash
npm install
uv sync --project apps/docgen-fastapi --group dev
npm run api:generate
```

## Native Development

Start PostgreSQL, pgvector, MinIO, and the bucket initializer:

```bash
npm run infra:up
```

Start these processes in separate terminals:

```bash
cd apps/api-spring
FASTAPI_BASE_URL=http://localhost:8090 ./mvnw spring-boot:run -Dspring-boot.run.profiles=local
```

```bash
cd apps/docgen-fastapi
uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8090
```

```bash
npm run start --workspace=@elcathon/frontend-vibe -- --host 127.0.0.1 --port 4200
```

Open `http://localhost:4200`. On localhost, the actor selector provides the local Author,
Reviewer, Approver, and Admin identities. The local security profile is not a production identity
provider.

## Service Map

| Component | Default address | Purpose |
| --- | --- | --- |
| Angular | `http://localhost:4200` | Canonical web product |
| Spring | `http://localhost:8080` | Public API, workflow, authorization, traceability |
| Spring health | `http://localhost:8080/actuator/health` | Readiness |
| Spring OpenAPI | `http://localhost:8080/v3/api-docs` | Runtime public contract |
| FastAPI | `http://localhost:8090` | Internal deterministic DOCX/XLSX renderer |
| PostgreSQL | `localhost:55432` | Ledger and pgvector retrieval |
| MinIO | `http://localhost:9000` | Source and export bytes |
| MinIO console | `http://localhost:9001` | Local storage administration |

The active runtime has no second frontend and no Neo4j service. Traceability is reconstructed from
the relational revision ledger and immutable retrieval snapshots.

## Full Stack Containers

```bash
npm run infra:full
docker compose -f infra/compose/docker-compose.full.yml ps
docker compose -f infra/compose/docker-compose.full.yml logs -f
```

Stop it with:

```bash
npm run infra:full:down
```

## Execution Modes

- `REPLAY` uses the pinned replay package and immutable retrieval snapshot. It makes no live model
  call and is the default deterministic verification path.
- `LIVE` uses only the configured provider adapter. A provider error records a failed LIVE attempt;
  it never falls back to REPLAY.

Configure LIVE through `AI_LIVE_BASE_URL`, `AI_LIVE_PROVIDER`, and `AI_LIVE_MODEL`. Do not put live
credentials in committed files.

## Verification

Run the complete release gate from the repository root:

```bash
npm run verify
```

The gate runs contract drift checks, Spring tests with JaCoCo thresholds, renderer tests and
determinism checks, Angular lint/build/unit coverage, Compose validation, all Chromium/API
Playwright cases, and the 321-ID executed-evidence validator.

Focused commands:

```bash
npm run contracts:check
npm run test:backend
npm run test:renderer
npm run test:frontend
npm run build
npm run infra:check
npm run test:e2e
```

## Reset And Troubleshooting

Reset local state only when disposable development data may be removed:

```bash
npm run infra:reset
```

| Symptom | Check |
| --- | --- |
| Spring cannot connect to PostgreSQL | `docker compose -f infra/compose/docker-compose.yml -p elcathon ps` |
| Upload/export cannot reach storage | Run `npm run infra:up` so `minio-init` creates `elcathon-local` |
| UI cannot reach Spring | Confirm Spring port and `ELCATHON_API_URL`; the Angular proxy reads it at startup |
| Renderer call fails | Confirm `/health` on port 8090 and `FASTAPI_BASE_URL` in Spring |
| Flyway validation fails on disposable local data | Run `npm run infra:reset` and restart Spring |
| Playwright default ports are occupied | Set `E2E_API_PORT`, `E2E_RENDERER_PORT`, and `E2E_FRONTEND_PORT` |

See `specs/003-offer-generation/quickstart.md`, `docs/architecture.md`, and
`docs/runtime-topology.md` for the complete contract and architecture.
