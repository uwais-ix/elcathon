# Retirement Inventory: Traceable Offer Generation

**Feature**: `003-offer-generation`
**Inventory date**: 2026-07-11
**Status**: Removed from the feature branch; final integrated verification remains tracked by
T091-T094 in `tasks.md`.

This inventory records prototype surfaces that conflict with the governed offer architecture. It
distinguishes removed executable code from retained migration or decision history. A historical
name appearing in Flyway V1-V3 or a superseded ADR does not make that surface active.

## Product Frontend

| Retired surface | Disposition | Replacement |
| --- | --- | --- |
| `apps/frontend-crafted/**` | Application, workspace, image, Compose, nginx, CORS, CI, Dependabot, and Playwright references removed | `apps/frontend-vibe` |
| `/stream/:key`, `/runs/:id`, prototype stream/run pages | Removed from route manifest | `/streams`, `/offers`, `/offers/:offerId/workspace` |
| Fabricated document viewer and AI chat | Components, service, local models, and routes removed | Revision content and structured citation evidence pages |
| Blueprint editor | Pages, shared editor, models, and routes removed | Versioned stream-definition administration |
| Graph and flow visualizations | Pages, diagrams, shared graph/flow components, and routes removed | Relational `/offers/:offerId/trace` view |
| Training, feedback analytics, dashboards, domains, and document configuration | Prototype Admin pages and services removed | Stream versions, users/roles, and append-only audit pages |
| WebSocket-only dashboard state | Client service removed | Persisted attempt polling and page reload reconstruction |

The canonical route source is `apps/frontend-vibe/src/app/app.routes.ts`. Retired-route absence is
owned by `PW-RT-RETIRE-001` through `PW-RT-RETIRE-010` in
`tests/e2e/specs/route-states.spec.ts`.

## Spring Prototype

The following production packages under
`apps/api-spring/src/main/java/com/elcathon/offerengine/` were removed:

- `admin/**`
- `calculation/**`
- legacy `common/**` and `config/**`
- `document/**`
- `domain/**`
- legacy `export/**`
- legacy `integration/**`
- `run/**`
- `skill/**`, including fixture fallback
- `websocket/**`

The active application scans only `com.elcathon.offerengine.v1`. Its public surface is the 42
operation `/api/v1` contract implemented by `v1/api/PublicOfferApiController.java`. Runtime
Springdoc parity and representative retired-route absence are checked by
`BackendContractIntegrationTest`.

Removed prototype endpoint families include:

```text
/api/domains/**
/api/streams/**
/api/runs/**
/api/admin/dashboard/**
/api/admin/feedback/**
/api/admin/training/**
/api/admin/suggestions/**
/api/documents/**
/api/calculations/**
/api/integration/**
/api/export/**
/ws/**
```

There is no compatibility controller or dual write. Missing legacy operations remain missing; they
must not be remapped to generic authentication or server errors.

## Runtime And Delivery

| Retired item | Disposition |
| --- | --- |
| Neo4j service, volume, credentials, and health dependency | Removed from active Compose and environment topology |
| Crafted frontend service and ingress | Removed from Compose and Kubernetes manifests |
| Crafted CI and dependency-update jobs | Removed |
| Two-frontend Playwright project matching and smoke specs | Removed; one Chromium project plus one public API project remain |
| Automatic live-to-fixture fallback profile | Removed; `LIVE` and `REPLAY` remain explicit attempt modes |
| Browser access to renderer/storage/provider | Not present in canonical topology; Spring remains the only browser business API |

## Retained History

The following artifacts intentionally remain:

- Flyway `V1__init_schema.sql`, `V2__admin_schema.sql`, and `V3__calculation_schema.sql` so existing
  databases can migrate forward. Their tables have no active controller or product UI.
- Superseded ADRs documenting why the crafted frontend, fixture fallback, blueprint editor, graph
  visualization, and smoke-only E2E approach were replaced.
- Curated, Windows-safe fixtures under `packages/shared-fixtures/` and `tests/e2e/fixtures/`.

The ignored Office/PDF source corpus is not part of this inventory and must not be committed.

## Release Confirmation Still Required

Retirement is not release-proven solely by deleted files. The final integrated run must still prove:

1. Runtime Spring OpenAPI exposes exactly the canonical 42 operations.
2. Retired API paths are unmapped and authenticated misses retain correct HTTP semantics.
3. All retired browser paths reach the canonical shell without invoking retired APIs.
4. Compose, CI, workspaces, Dependabot, and deployment manifests contain no crafted or Neo4j
   runtime entry.
5. The final 321 evidence IDs execute successfully with no skip, focus, quarantine, unexpected
   browser error, or unhandled request failure.
