# CI/CD

## Pull Request Verification

`.github/workflows/ci.yml` runs on pushes and pull requests to the maintained branches. Every
run executes the same independent checks so a shared contract change cannot skip a consumer.

| Job | Checks |
|-----|--------|
| `api-contract` | Canonical/owner OpenAPI validation and drift, generated TypeScript client is current |
| `backend` | Java 21, `./mvnw verify -B` |
| `renderer` | Python 3.12, locked uv sync, Ruff, pytest, coverage thresholds |
| `frontend` | Node 22, Angular lint, thresholded unit coverage, canonical production build |
| `runtime` | Core and full Docker Compose configuration |
| `e2e` | PostgreSQL/MinIO plus the complete Playwright API and browser release suite |
| `docs` | No empty Markdown source files |
| `verify` | All preceding jobs completed successfully |

Renderer tests include OpenAPI compatibility, malformed-request failures, valid DOCX/XLSX
semantics, reviewed golden checksums, and 100 repeated renders per format. CI enforces at least
90% line coverage and 80% branch coverage for the renderer application.

## Local CI Equivalent

```bash
npm ci
npm run verify
```

The generated-client check is non-mutating. Run `npm run api:generate` deliberately after a
contract change, review the diff, and then rerun `npm run api:check`.

Run the release suite directly when iterating on system behavior:

```bash
npm run infra:up
npx playwright install chromium
npm run test:e2e
npm run infra:down
```

## Dependency Updates

Dependabot monitors the root npm workspace, Maven API, Python renderer, and GitHub Actions.
The retired frontend is not part of workspaces, builds, Compose, or dependency automation.

## Delivery

The repository does not deploy automatically. Add release jobs only after a target environment,
image registry, migration policy, and rollback procedure are approved. Use GitHub OIDC instead
of long-lived cloud credentials where the target supports it.

## Wiki Sync

`docs/wiki/**` is the repository-owned wiki source. The wiki-sync workflow publishes changes
after a merge to `main` when the repository wiki is enabled and reachable; otherwise the
workflow leaves the committed Markdown as the source of truth.
