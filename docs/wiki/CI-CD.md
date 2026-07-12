# CI/CD

## Pull Request Verification

`.github/workflows/ci.yml` runs on pushes and pull requests to `main`, `lane/**`, and `003/**`.
Jobs are intentionally complete rather than path-filtered so a shared contract or runtime change
cannot skip a consumer.

| Job | Checks |
| --- | --- |
| `api-contract` | Canonical/owner OpenAPI validation and drift, generated TypeScript client, client build |
| `backend` | Java 21, `./mvnw verify -B`, Spring runtime contract, and JaCoCo report |
| `renderer` | Python 3.12, locked uv sync, Ruff lint/format, pytest, coverage gate |
| `frontend` | Node 22, generated client, Angular lint and thresholded unit coverage, canonical build |
| `runtime` | Core and full Docker Compose configuration |
| `e2e` | PostgreSQL/pgvector and MinIO plus complete Playwright API/browser release suite |
| `docs` | Reject empty Markdown files |
| `verify` | Require every preceding job to report success |

The E2E job installs Java, Node, Python/uv, and Chromium, starts stateful dependencies, then runs
`npm run test:e2e`. Playwright starts Spring, FastAPI, and Angular with isolated configuration. Its
static validator owns 321 evidence IDs before execution; its result validator confirms that every
owner actually passed afterward.

## Coverage Terms

One hundred percent Playwright means 321/321 requirement, scenario, route-state, role, operation,
and transition evidence IDs execute and pass. It does not mean JavaScript line coverage.

Initial source-code regression floors are reported separately:

| Component | Floor |
| --- | --- |
| Angular | 15% statements, 15% branches, 6% functions, 13% lines |
| Spring | 80% lines, 60% branches |
| Renderer | 90% lines, 80% branches |

These floors may only ratchet upward. Angular, Spring JaCoCo, and renderer enforcement are configured
and passed in the integrated release verification.

## Local Equivalent

```bash
npm ci
npm run verify
```

For direct system iteration:

```bash
npm run infra:up
npx playwright install chromium
npm run test:e2e
npm run infra:down
```

When the standard ports are occupied, set `E2E_API_PORT`, `E2E_RENDERER_PORT`, and
`E2E_FRONTEND_PORT`. Existing processes are reused only when `E2E_REUSE_SERVERS=true` is explicit.

## Contract Changes

1. Edit the canonical YAML under `specs/003-offer-generation/contracts/`.
2. Update its owner copy.
3. Run `npm run api:generate` and review the generated TypeScript schema.
4. Run owner-copy validation, `npm run api:check`, Spring runtime parity, renderer contract tests,
   and affected Playwright evidence.

Generated Spring interface/delegate code is not used. The running Springdoc operation set is the
server parity boundary.

## Dependency Updates

Dependabot monitors:

| Ecosystem | Location |
| --- | --- |
| npm | `/` root workspace |
| Maven | `/apps/api-spring` |
| pip | `/apps/docgen-fastapi` |
| GitHub Actions | `/` |

There is no crafted-frontend dependency job.

## Delivery And Wiki Sync

Application deployment is not automated. Add release jobs only after the target environment,
registry, migration policy, and rollback procedure are approved; prefer GitHub OIDC over long-lived
cloud credentials.

`docs/wiki/**` is canonical wiki source. `.github/workflows/wiki-sync.yml` publishes it after a
merge to `main` when the private repository wiki is enabled and reachable. Otherwise committed
Markdown remains authoritative.
