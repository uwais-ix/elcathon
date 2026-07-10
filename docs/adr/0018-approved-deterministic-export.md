# ADR-0018: Approved Revision Deterministic Export

Date: 2026-07-10
Status: Accepted

## Context

An offer package must be attributable to one approved revision. The prototype export path
can call the renderer with a mismatched contract and return fabricated fallback metadata on
failure. It does not yet prove that every required asset came from the approved web offer.

## Decision

- A published stream version defines required deliverables and immutable renderer/template
  references. The first `light_maintenance_response` stream requires the reviewed web
  offer, DOCX, XLSX, and a machine-readable traceability manifest.
- Export starts only for a promoted revision with completed blocking gates and an eligible
  approval decision. Authoring or promotion actors cannot approve their own revision.
- Spring Boot owns export authorization, orchestration, durable attempts, object-storage
  writes, checksums, and current-package selection.
- FastAPI is an internal deterministic renderer. It receives a resolved, versioned render
  payload and returns rendered bytes plus manifest metadata. It owns no AI, approval,
  business state, or current-offer decision.
- Every export attempt and asset records its approved revision, stream and deliverable
  definition versions, template and renderer versions, integrity identifier, object key,
  status, timing, and failure.
- The traceability manifest links the package to source versions, generation attempt,
  offer revision, citations, feedback lineage, gate evaluations, approval, export attempt,
  and all asset integrity identifiers.
- A partial render is not a complete package. Retrying creates a new attempt; failed or
  partial assets remain historical and never appear as the current deliverable set.
- Identical resolved payloads, renderer versions, and templates must produce identical
  normalized assets and integrity identifiers. No client or server may fabricate a
  download URL or checksum after failure.

## Consequences

- The Spring and FastAPI payload/response contract must be versioned and contract-tested.
- Renderers must remove volatile metadata or normalize it before integrity calculation.
- Object storage remains provider-neutral through the S3-compatible contract.
- Export is the final governed lifecycle stage, not an early draft convenience.
- The existing export stub and fallback response require replacement; this ADR does not
  claim that replacement is complete.

## Amends

- Amends ADR 0005 by defining governed use of object storage for export assets.

## Related

- `specs/003-offer-generation/spec.md`
- `apps/docgen-fastapi/`
- `apps/api-spring/src/main/java/com/elcathon/offerengine/export/`
