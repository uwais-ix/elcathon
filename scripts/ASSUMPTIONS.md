# Elcathon Build Assumptions

> Documented at start of indefinite build session.
> Updated automatically by engine.sh after each SpecKit cycle.

## Project & Scope

- **A1**: Product name is "Superskills Offer Stream Platform" (from memory graph).
- **A2**: MVP uses one user role: Stream Admin. No multi-tenant/auth in Phase 1.
- **A3**: First demo stream is `light_maintenance_response` under domain `light`, shared with `strategic_normal`.
- **A4**: Spring Boot is the only public API; Angular never calls FastAPI directly.
- **A5**: PostgreSQL + pgvector is authoritative. MinIO stores files. Neo4j is optional.
- **A6**: FastAPI renders documents only — no business logic, no AI, no persistence.
- **A7**: No API gateway in Phase 1 (direct Angular → Spring Boot).
- **A8**: Two frontends share the same API contract (never fork for one frontend).

## Technology

- **A9**: Java 21 + Spring Boot 3.x for backend.
- **A10**: Angular 21 + PrimeNG for frontend-vibe; Angular 21 + SCSS for frontend-crafted.
- **A11**: Python 3.12+ + FastAPI for docgen.
- **A12**: OpenAPI generates TypeScript client for both Angular apps.
- **A13**: Catppuccin Mocha theme via custom PrimeNG Aura preset.
- **A14**: Docker Compose for stateful deps; native processes for app hot-reload.
- **A15**: PostgreSQL on host port 55432; MinIO API 9000 / console 9001.

## Repository & Git

- **A16**: GitHub private repo at `github.com/uwais-ix/elcathon`.
- **A17**: Worktrees in `.worktrees/*` with lane branches `lane/*`.
- **A18**: No force-push; no commit hooks that reject CI-unvalidated changes.
- **A19**: Wiki source is `docs/wiki/**`; GitHub Wiki is generated target.
- **A20**: Local corpus dirs (`light/`, `strategic|normal/`) are git-ignored.

## Code Generation

- **A21**: Generated stubs/fixtures are committed (not gitignored) until real data exists.
- **A22**: Scaffold code is functional but not production-hardened (MVP quality).
- **A23**: Tests are smoke-level first, expanded in refinement phase.

## Build Engine

- **A24**: `scripts/engine.sh` runs indefinitely, re-planning via SpecKit when tasks run out.
- **A25**: After every 5 completed tasks, engine runs `$speckit-checklist` + re-spec.
- **A26**: On task failure (3 retries), the task is skipped and logged for user review.
- **A27**: Engine commits + pushes after every phase boundary.
- **A28**: Engine logs are in `scripts/logs/` with timestamps.

## Environment

- **A29**: Docker/Docker Compose available for infra services.
- **A30**: Node.js (compatible with Angular 21), pnpm, Java 21, Maven, Python 3.12+ or uv available.
- **A31**: Task runner (`task`) available (optional, engine uses bash directly if not).
- **A32**: OpenAI API key available for SpecKit if needed (else offline mode).
