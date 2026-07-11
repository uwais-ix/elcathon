# ADR-0014: Full-Stack Docker Compose with Dockerfiles

Date: 2026-07-08
Status: Accepted; application list amended by ADR-0015

## Context

The hybrid local runtime (Docker for infrastructure, native for apps) works well for development but doesn't represent a production-like deployment. We need a way to run the entire stack in Docker for integration testing, CI, and future deployment.

## Decision

- Add **Dockerfiles** to all 4 application components:
  - `apps/api-spring/Dockerfile` — multi-stage: Maven build → Temurin 21 JRE
  - `apps/docgen-fastapi/Dockerfile` — Python 3.12 slim → uvicorn
  - `apps/frontend-vibe/Dockerfile` — multi-stage: Node 22 build → nginx
  - `apps/frontend-crafted/Dockerfile` — multi-stage: Node 22 build → nginx
- Create `infra/compose/docker-compose.full.yml` that extends the base compose file and adds all 4 apps
- Apps connect to infrastructure via Docker networking (service names, not localhost)
- Health checks on all services
- Frontends served via nginx with SPA fallback routing

## Consequences

- `docker compose -f infra/compose/docker-compose.full.yml up -d --build` runs everything
- Full stack is reproducible across environments
- Same compose file can be used in CI for integration tests
- Nginx handles SPA routing for Angular apps
- Multi-stage builds keep production images small
- Frontend-vibe Dockerfile builds from repo root (needs theme-catppuccin package)

## Related

- `infra/compose/docker-compose.full.yml` — full stack compose
- `apps/*/Dockerfile` — per-app Dockerfiles
- `Taskfile.yml` — `infra:up:full`, `infra:down:full`, `infra:logs:full` tasks
