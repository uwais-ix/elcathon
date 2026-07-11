# ADR-0016: Relational Revision Ledger And Governed Feedback

Date: 2026-07-10
Status: Accepted

## Context

The prototype stores runs, artifacts, feedback, gates, and audit records, but it cannot
reconstruct which immutable stream definition, source versions, generation attempt,
feedback, approval, and export produced a deliverable. Feedback is currently bookkeeping;
it does not create a reviewable candidate without overwriting prior work.

The product needs durable lineage and current-state queries, but full event sourcing would
add complexity that the first offer stream does not require.

## Decision

- PostgreSQL with pgvector is the authoritative business and retrieval store.
- Use a relational revision ledger, not full event sourcing. Immutable records capture
  published stream versions, source versions, generation attempts, offer revisions,
  content units, citations, feedback, gate evaluations, approval decisions, export
  attempts, export assets, and audit events.
- Mutable aggregates may hold an optimistic-lock version and a pointer to the current
  revision, but they must not rewrite historical decisions or lineage records.
- A feedback request targets an exact revision and content unit. Regeneration creates a
  new attempt and, on success, an immutable candidate revision linked to its base and
  feedback.
- A candidate never becomes active automatically. A Reviewer compares it with its base
  and explicitly promotes or rejects it with a reason. A stale candidate remains
  historical and requires explicit review.
- Promotion invalidates gate and approval readiness for the new revision. Gate results and
  approval decisions are revision-specific.
- Accepted feedback does not silently retrain a model or mutate shared prompts, skills,
  templates, or stream configuration. Any later learning dataset or configuration change
  follows its own reviewed and versioned workflow.
- Neo4j and graph projections are not part of the active product topology. Traceability is
  queried from the relational ledger unless a future ADR justifies a projection.

## Consequences

- Current offer state is derived from explicit pointers and legal state transitions while
  historical evidence remains append-only.
- All mutation APIs need actor, reason, correlation identity, and concurrency semantics.
- Source trace becomes structured citation records rather than opaque text.
- Retention, indexes, and schema migrations must account for immutable lineage volume.
- The existing run/artifact/feedback schema is a prototype and requires migration; this ADR
  does not describe it as already compliant.

## Amends

- Amends ADR-0010: document feedback is governed revision feedback, not implicit training.
- Replaces the optional Neo4j projection described in earlier architecture documents.

## Related

- `specs/003-offer-generation/spec.md`
- `docs/architecture.md`
