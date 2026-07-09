# Decisions

Architecture decisions live in `docs/adr/`.

## Accepted

| ADR | Status | Summary |
|-----|--------|---------|
| [0001](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0001-github-monorepo.md) | Accepted | GitHub private monorepo for all components |
| [0002](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0002-direct-angular-to-spring.md) | Accepted | Direct Angular → Spring Boot, no gateway |
| [0003](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0003-hybrid-local-runtime.md) | Accepted | Docker Compose for deps, native apps for hot reload |
| [0004](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0004-spec-first-adaptation.md) | Accepted | Build runnable skeleton first, then deepen with SpecKit |
| [0005](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0005-provider-neutral-object-storage.md) | Accepted | Provider-neutral S3-compatible object storage contract |
| [0006](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0006-angular-primeNG-vibe.md) | Accepted | Angular 21 + PrimeNG for vibe frontend |
| [0007](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0007-angular-scss-crafted.md) | Accepted | Angular 21 + hand-crafted SCSS for crafted frontend |
| [0008](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0008-fixture-backed-skills.md) | Accepted | Fixture-backed skills in Phase 1 (superseded by ADR-0009) |
| [0009](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0009-spring-ai-integration.md) | Accepted | Spring AI integration with Ollama/OpenAI/fixture |
| [0010](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0010-document-viewer.md) | Accepted | AI-powered document viewer architecture |
| [0011](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0011-blueprint-editor.md) | Accepted | Blueprint visual scripting editor |
| [0012](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0012-graph-visualization.md) | Accepted | Interactive graph visualization with D3/Canvas |
| [0013](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0013-playwright-e2e.md) | Accepted | Playwright E2E testing for API + UI smoke tests |
| [0014](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0014-full-stack-docker.md) | Accepted | Full-stack Docker Compose with Dockerfiles |

## Update Rule

When an architecture decision changes:

1. Add a new ADR or amend the existing ADR status.
2. Update `docs/wiki/Architecture.md`.
3. Update this page.
4. Update `/home/uwaisix/workspace/projects/elcathon/decisions.md` if the baseline changed.
