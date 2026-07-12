# ADR-0020: Exact Versioned Retrieval Snapshots

Date: 2026-07-11
Status: Accepted

## Context

An offer generation attempt must be reproducible from the evidence recorded before the AI call.
A global approximate vector index combined with an offer filter can return too few eligible chunks,
and validating old snapshots against only the currently active embedding configuration would make
history unverifiable after a model upgrade.

## Decision

- Every generation command persists the complete sorted list of eligible source-version IDs before
  invocation. The input hash is recomputed from that list during integrity validation.
- The active retrieval mode is `EXACT_SOURCE_SCOPE`: PostgreSQL first materializes chunks belonging
  to the eligible source versions and embedding-model key, then applies exact cosine ordering and a
  deterministic ordinal/identity tie-break.
- Chunk identity and uniqueness include the embedding-model key. A model change writes new chunk and
  snapshot rows; it never reinterprets an existing vector.
- Snapshot configuration is immutable and includes algorithm key, search mode, distance metric,
  result limit, embedding-model key, and dimensions. Historical reads resolve that configuration
  through an explicit supported-version registry rather than comparing it with only the active one.
- Snapshot, item, chunk, source, and generation-attempt relationships are constrained by `offer_id`.
  Generation consumes the immutable snapshot foreign key and cross-checks the attempt projection.
- Offer-row locks serialize generation admission and revision-number allocation. Concurrent commands
  cannot create two initial attempts or reuse one revision number for the same offer.
- Source admission/readiness uses that same offer lock; actor-row locks serialize idempotency receipts.
  Async source, generation, gate, and export workers atomically claim persisted work before external
  calls, and persistence failures are terminalized in a fresh transaction.
- The HNSW index remains available for a separately versioned future approximate mode. It is not part
  of `EXACT_SOURCE_SCOPE` correctness or release evidence.

## Consequences

- Results do not depend on unrelated offers or approximate-index scan breadth.
- Model upgrades require a new supported configuration and re-indexed immutable chunk rows.
- Removing a supported historical configuration is a breaking retention decision and requires a new
  ADR plus migration policy.
- Exact scoped ranking trades global approximate-search throughput for deterministic evidence. A
  future performance feature may introduce a distinct approximate mode without changing old traces.

## Amends

- Amends ADR-0016 with the retrieval and offer-scoped integrity rules.
- Amends ADR-0017 by defining the evidence pin consumed by both LIVE and REPLAY attempts.

## Related

- `specs/003-offer-generation/plan.md`
- `specs/003-offer-generation/data-model.md`
- `docs/architecture.md`
