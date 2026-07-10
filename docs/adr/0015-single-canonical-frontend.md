# ADR-0015: Single Canonical Product Frontend

Date: 2026-07-10
Status: Accepted

## Context

The prototype created two Angular applications over independently maintained transport
models. Their routes, behavior, and backend assumptions have already diverged. Maintaining
two product surfaces would multiply accessibility, workflow, contract, and browser-test
work while obscuring which interface is authoritative.

Several prototype-only screens also present locally fabricated blueprint, graph, flow, and
document data as if it were authoritative product state. Those screens cannot remain part
of a traceable offer workflow until they consume explicit backend contracts.

## Decision

- `apps/frontend-vibe` is the only canonical product interface.
- Useful visual treatment from `apps/frontend-crafted` may be migrated into the canonical
  application, but the crafted application will then be removed from routes, builds,
  runtime topology, and release evidence.
- The canonical frontend consumes a generated TypeScript client from the Spring OpenAPI
  contract. Feature-local transport DTOs must not create a parallel contract.
- Product routes cover stream administration, offer creation, source intake, generation,
  review, revision comparison, governance, approval, export, and audit evidence.
- Prototype blueprint, generic graph, generic flow, and fabricated document views are not
  active product capabilities. A view may return only when an approved requirement and an
  authoritative API contract support it.
- Source and deliverable viewing may remain, but identifiers and content must resolve to
  persisted source versions, revisions, citations, or export assets. The interface must not
  fabricate successful data after a request fails.

## Consequences

- Frontend implementation and Playwright evidence have one route tree and one accessibility
  standard.
- Contract generation becomes a required build check.
- Removing `frontend-crafted` requires updates to Compose, CORS, scripts, CI, and docs.
- Existing prototype-only routes remain migration debt until removed or rebuilt against an
  approved contract; this ADR does not claim that work is complete.

## Supersedes And Amends

- Supersedes ADR 0007, ADR-0011, and ADR-0012.
- Amends ADR 0006 by making its Angular and PrimeNG application the product frontend.
- Amends ADR-0014 by reducing the target full-stack application list to one frontend.

## Related

- `specs/003-offer-generation/spec.md`
- `apps/frontend-vibe/`
- `apps/frontend-crafted/`
- `packages/api-client/` (target; not yet implemented)
