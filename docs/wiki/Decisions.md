# Decisions

Architecture decisions live in `docs/adr`.

## Accepted

| ADR | Decision | Summary |
| --- | --- | --- |
| [0001](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0001-github-monorepo.md) | GitHub private monorepo | Use one private repo for Phase 1 so backend, frontends, contracts, infra, CI, and docs evolve together. |
| [0002](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0002-direct-angular-to-spring.md) | Direct Angular to Spring Boot | Do not add Spring Cloud Gateway or NestJS in Phase 1; both Angular apps call Spring Boot directly. |
| [0003](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0003-hybrid-local-runtime.md) | Hybrid local runtime | Docker Compose runs stateful dependencies; Java, Python, and Angular run natively for hot reload. |
| [0004](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0004-spec-first-adaptation.md) | Spec-first adaptation | Build the runnable skeleton first, then use SpecKit to deepen only the requirements the demo needs. |
| [0005](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0005-provider-neutral-object-storage.md) | Provider-neutral object storage | Keep MinIO as local/CI implementation detail, use provider-neutral S3-compatible storage contract in application architecture, and require private buckets with presigned access. |

## Update Rule

When an architecture decision changes:

1. Add a new ADR or amend the existing ADR status.
2. Update `docs/architecture.md`.
3. Update this page and `docs/wiki/Architecture.md`.
4. Update `/home/uwaisix/workspace/projects/elcathon/decisions.md` if the baseline changed.
