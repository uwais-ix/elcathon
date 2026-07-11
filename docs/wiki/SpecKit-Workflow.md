# SpecKit Workflow

SpecKit is the architecture and scope authority for product changes.

## Command Sequence

```text
$speckit-constitution    Review or amend non-negotiable project principles
$speckit-specify         Define user intent, requirements, scenarios, and success criteria
$speckit-clarify         Resolve material ambiguity before design when needed
$speckit-plan            Record architecture, contracts, persistence, runtime, and test strategy
$speckit-tasks           Generate dependency-ordered executable tasks with real paths
$speckit-analyze         Check cross-artifact consistency without editing
$speckit-implement       Execute checked tasks and preserve verification evidence
```

Do not use a successful scaffold or static evidence mapping as proof that a feature is complete.
Final status comes from the commands and result artifacts required by the active plan.

## Active Feature

| Spec | Status | Description |
| --- | --- | --- |
| `specs/001-component-bootstrap/` | Historical complete | Initial monorepo component scaffold |
| `specs/002-admin-training/` | Superseded | Prototype Admin/training assumptions replaced by governed offer work |
| `specs/003-offer-generation/` | Verified baseline | Source-grounded offer, immutable feedback loop, gates, approval, export, traceability |
| `specs/004-ai-stream-studio/` | Implementation in progress; expanded verification pending | Guided stream configuration, AI proposals, web views, dashboard, contextual help |

The governed baseline contains:

- `spec.md`: 68 functional requirements and 48 acceptance scenarios;
- `plan.md`: actual `v1`, `pages/**`, pgvector, contract, H2/Compose, and coverage architecture;
- `data-model.md`: relational ledger and immutable retrieval evidence;
- `contracts/`: canonical public and renderer OpenAPI YAML;
- `tasks.md`: current artifact status plus unchecked release gates;
- `requirements-traceability.md` and `test-matrix.md`: 321 Playwright evidence IDs;
- `retirement-inventory.md`: removed prototype surfaces and retained history.

Feature 004 adds 30 requirements, 26 scenarios, eight public operations, one active route, and 97
new evidence IDs. Its `spec.md`, `plan.md`, `research.md`, `data-model.md`, API companion contract,
tasks, quickstart, traceability matrix, and test matrix keep the guided configuration architecture
separate from the stable offer-lifecycle specification. The combined release denominator is 98
requirements, 74 scenarios, 16 routes, 50 operations, 13 transitions, seven role branches, and 418
unique Playwright evidence IDs.

## Change Rules

1. Change canonical contracts and SpecKit intent before a consumer when behavior changes.
2. Keep `docs/architecture.md`, ADRs, and `docs/wiki/**` synchronized with an architecture decision.
3. Use actual implementation paths in `tasks.md`; logical contexts do not require matching package
   directories.
4. Mark implementation artifacts separately from pass/fail verification tasks.
5. Change evidence matrices to `COVERED` only from the final Playwright JSON result validator.
6. Refresh GitNexus after material implementation and before release completion.

## Current Decisions

- One Angular frontend: `apps/frontend-vibe`.
- Canonical public YAML generates TypeScript; Spring parity is checked at runtime, not through
  generated server interfaces.
- PostgreSQL/pgvector is authoritative; retrieval snapshots freeze ranked source evidence.
- Fast Spring tests use H2; full E2E exercises Compose PostgreSQL/pgvector and MinIO.
- LIVE and REPLAY are explicit, with no fallback.
- Reviewer feedback creates immutable candidates and requires explicit promote/reject.
- Export is the final stage and uses one approved revision for web, DOCX, XLSX, and manifest.
- One hundred percent Playwright means all 418 mapped evidence IDs execute and pass; source coverage
  is reported separately.
