# Data Model: AI Stream Studio

## Existing Aggregate Extension

`og_stream_versions` remains the aggregate root and gains:

| Field | Meaning |
|-------|---------|
| `draft_revision` | Monotonic optimistic-concurrency token for DRAFT updates |
| `copied_from_version_id` | Immutable derivation reference for cross-stream duplication |
| `payload` | Compiled schema-versioned definition document |

The schema-two payload contains `inputs`, `canonicalFields`, `templates`, `templateBindings`,
`calculations`, `webView`, `gates`, `deliverables`, `generationRuntime`, `executionPlan`, and provenance.
In a draft, `generationRuntime` represents an approved preset selection plus bounded parameters and may
include the current sanitized profile projection for display. Publication resolves that selection again and
replaces it with the concrete immutable snapshot. Published rows remain immutable under the existing V4
trigger.

## Template Version

Immutable metadata for exact stored bytes:

- identity, key, name, purpose (`INPUT`, `OUTPUT`, `REFERENCE`), media type;
- object key, size, SHA-256, analyzer version;
- status (`READY`, `NEEDS_ATTENTION`), extracted analysis, warnings;
- creating actor and timestamp.

The analysis contains stable regions with `regionKey`, kind, label, data type, locator, sample, and optional
formula text. A stream draft references template-version IDs; duplication reuses immutable references.
Unsupported, unsafe, malformed, or oversized uploads never become template versions or draft references.
Their hash, analyzer outcome, actor, time, correlation identity, and safe failure code are retained in the
append-only audit ledger as rejected analysis evidence.

## Configuration Proposal

Immutable attempt against one exact draft revision:

- explicit `LIVE`/`REPLAY`, status, brief and normalized input hash;
- selected template IDs/hashes;
- resolved assistant runtime snapshot and hash;
- prompt/generator versions, provider/model/usage/timing/failure;
- grouped proposal, warnings, output hash.

Transitions: `PENDING -> RUNNING -> READY_FOR_REVIEW | FAILED`, followed by an immutable decision.

## Configuration Decision

- proposal ID, `APPLIED` or `DISMISSED` outcome;
- selected groups, reason, actor/time;
- expected base revision, before/after draft hashes, resulting draft revision.

An apply against any other revision is rejected as stale and records no mutation. `STALE` is a derived
presentation status for an otherwise immutable ready proposal whose base revision is older than the current
draft. The rejected decision attempt is retained as audit evidence; the proposal row is not rewritten.

## Runtime Selection And Snapshot

A draft selection contains only an advertised preset key and bounded non-secret parameters. The browser may
show the catalog's current provider/model projection, but those values are not authority and cannot select an
unadvertised model. At publication, Spring resolves the active preset into a safe snapshot persisted in
proposals and published definitions:

- preset key/version/display name;
- provider and concrete model;
- allowlisted non-secret parameters;
- adapter version and canonical configuration hash.

Historical generation verifies the pinned snapshot and does not consult or reinterpret the current profile.

## Stream Validation Snapshot

An idempotent Admin validation command evaluates the exact draft revision through the same validator used by
publication. Its response and append-only audit evidence retain:

- validation identity, stream version, draft revision, configuration hash, actor, and time;
- a valid flag and explicit groups keyed by the seven stable Studio steps;
- typed field/code/message issues, with no mutation of the draft.

## Canonical Field And Mapping

Canonical fields have stable keys, friendly labels, types (`TEXT`, `NUMBER`, `CURRENCY`, `PERCENT`, `DATE`,
`BOOLEAN`, `LIST`, `TABLE`), required state, description, and source policy. Template bindings map exact
template region IDs to field keys with direction `EXTRACTS_TO` or `BINDS_TO`.

## Calculation Definition

An acyclic expression tree of allowlisted operations. Every input references a canonical field or constant;
every output writes one canonical field. Rounding and missing-input behavior are explicit.

## Offer Dashboard

A computed read model, not an evidence aggregate: offer identity/state, progress stages, current logical-source
counts, revision/feedback/gate/approval/export summaries, recent activity, legal role-specific next action,
and role-filtered view links. Gate and approval summaries use only the active revision; Review remains hidden
until that immutable revision exists. Every declared offer state has one deterministic progress projection.

## Manual Revision Projection

A schema-two manual revision is an immutable child derived from one current active revision. The request carries
the complete normalized document for concurrency and integrity, but the server permits changes only to configured
scalar canonical fields. It records reason, changed field keys, affected web-section keys, removed citation IDs,
parent identity, and content hashes. Calculated fields are recomputed; affected content units become unsupported
and citation-free; unaffected units retain their evidence. Structural metadata, complex values, unknown fields,
calculated outputs, invalid types, and no-op requests are rejected without creating a revision.
