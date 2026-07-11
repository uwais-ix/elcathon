# Playwright Acceptance Evidence

This workspace tests one canonical Angular product and the public Spring API. It does not run the
retired crafted frontend.

From the repository root, start PostgreSQL and MinIO, install dependencies, and run:

```bash
docker compose -f infra/compose/docker-compose.yml up -d postgres minio minio-init
npm ci
npx playwright install chromium
npm run coverage:plan --workspace=tests/e2e
npm test --workspace=tests/e2e
```

Playwright starts Spring with the `e2e` profile, FastAPI on port 8090, and Angular on port 4200.
Release execution fails before opening a browser unless every requirement, scenario, route state,
public operation branch, transition branch, and role journey has exactly one executable owner.

The deterministic actor header is accepted only by local/E2E backend profiles. Production uses
bearer authentication.
