# Decisions

Architecture decisions live in `docs/adr/`. Historical decision bodies remain in place;
when direction changes, their status points to the superseding ADR.

## Current Decisions

| ADR | Status | Summary |
| --- | --- | --- |
| [0001](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0001-github-monorepo.md) | Accepted | Private GitHub monorepo for the MVP |
| [0002](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0002-direct-angular-to-spring.md) | Accepted | Browser application calls Spring Boot directly; no gateway in the current architecture |
| [0003](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0003-hybrid-local-runtime.md) | Accepted | Compose for stateful dependencies and native app hot reload |
| [0004](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0004-spec-first-adaptation.md) | Accepted | Refine the runnable prototype through SpecKit contracts and evidence |
| [0005](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0005-provider-neutral-object-storage.md) | Accepted; amended by 0018 | S3-compatible object storage, with governed export use |
| [0006](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0006-angular-primeNG-vibe.md) | Accepted; amended by 0015 | Angular and PrimeNG foundation for the canonical interface |
| [0010](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0010-document-viewer.md) | Amended by 0016/0017 | Viewer may remain only for persisted source/deliverable evidence; feedback and AI follow governed attempts |
| [0014](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0014-full-stack-docker.md) | Accepted; amended by 0015 | Full-stack Compose remains, with one target frontend |
| [0015](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0015-single-canonical-frontend.md) | Accepted | One generated-client Angular product surface; retire crafted and unsupported prototype views |
| [0016](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0016-relational-revision-ledger.md) | Accepted | PostgreSQL relational revision ledger and governed feedback candidate loop |
| [0017](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0017-explicit-ai-execution-modes.md) | Accepted | Explicit live/replay attempts with complete provenance and no silent fallback |
| [0018](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0018-approved-deterministic-export.md) | Accepted | Deterministic DOCX/XLSX/manifest export from one approved revision |
| [0019](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0019-complete-playwright-evidence.md) | Accepted | 100 percent requirements-mapped Playwright release evidence |
| [0020](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0020-exact-versioned-retrieval-snapshots.md) | Accepted | Exact model-versioned retrieval snapshots with offer-scoped integrity |
| [0021](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0021-guided-stream-configuration-studio.md) | Accepted | Guided typed stream configuration, immutable AI proposals, safe runtime presets, web views, and offer dashboard |

## Superseded Decisions

| ADR | Status | Superseded direction |
| --- | --- | --- |
| [0007](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0007-angular-scss-crafted.md) | Superseded by 0015 | Maintain a second hand-crafted Angular product frontend |
| [0008](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0008-fixture-backed-skills.md) | Superseded by 0009/0017 | Treat fixture-backed skill execution as the product intelligence path |
| [0009](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0009-spring-ai-integration.md) | Superseded by 0017 | Live provider with automatic fixture fallback; replaced by an explicit no-fallback provider adapter |
| [0011](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0011-blueprint-editor.md) | Superseded by 0015 | Generic blueprint editor as an active product capability |
| [0012](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0012-graph-visualization.md) | Superseded by 0015 | Generic graph views without an authoritative product contract |
| [0013](https://github.com/uwais-ix/elcathon/blob/main/docs/adr/0013-playwright-e2e.md) | Superseded by 0019 | Smoke-only Playwright coverage across two frontends |

## Implemented Direction

- `apps/frontend-vibe` is the only product frontend.
- PostgreSQL with pgvector is authoritative; each attempt freezes ranked chunk evidence in an
  immutable retrieval snapshot with the full eligible source list, an exact source-scoped model
  configuration, and a validated integrity hash.
  Pre-snapshot legacy attempts remain visibly `not recorded`; Neo4j is outside the active topology.
- Feedback creates a new attempt and immutable candidate; a Reviewer explicitly compares
  and promotes or rejects it.
- Every AI attempt explicitly selects `LIVE` or `REPLAY`; failure never changes modes.
- Author, Reviewer, Approver, and Admin responsibilities are enforced with actor-level
  separation of duties.
- The first stream completes only with one approved web offer plus deterministic DOCX,
  XLSX, and traceability manifest outputs.
- Admins configure streams through typed guided steps. Immutable template analysis and canonical
  fields connect Office regions, calculations, generated content, web views, and export bindings.
- AI stream design creates a reviewable `LIVE` or `REPLAY` proposal against one draft revision.
  The Spring profile supplies a safe default runtime preset; publication pins its concrete snapshot.
- Direct LIVE citations require explicit field-owned chunk IDs from the frozen retrieval snapshot.
  Manual corrections are server-derived canonical-field revisions that recalculate dependencies and
  invalidate only affected evidence.
- The offer dashboard projects the existing ledger and legal next action without changing lifecycle
  authority. Its governance summaries are active-revision scoped. Every active route and studio step
  has contextual help.
- Playwright release evidence maps and passes every in-scope obligation, route, operation,
  role branch, transition, failure path, and frontend regression.

These decisions are reflected by the verified feature branch implementation and its 418/418
executed Playwright evidence record in `specs/004-ai-stream-studio/verification.md`.

## Update Rule

When an architecture decision changes:

1. Add a superseding ADR and update the old ADR status without deleting its history.
2. Update `docs/architecture.md` and `docs/runtime-topology.md` when topology or ownership
   changes.
3. Update `docs/wiki/Architecture.md`, `docs/wiki/Component-Map.md`, and this page.
4. Update `/home/uwaisix/workspace/projects/elcathon/decisions.md` through the coordinator's
   workspace-document lane.
5. Do not describe target behavior as implemented until its automated evidence passes.
