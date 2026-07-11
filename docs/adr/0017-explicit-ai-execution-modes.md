# ADR-0017: Explicit AI Live And Replay Modes

Date: 2026-07-10
Status: Accepted

## Context

The prototype can silently replace a failed live AI call with fixture output. That behavior
makes a successful-looking offer impossible to attribute to the requested provider and
prevents reliable failure testing. Deterministic local and CI execution is still required,
but it must be an explicit execution mode rather than a fallback.

## Decision

- Every generation attempt explicitly selects `LIVE` or `REPLAY` before execution.
- `LIVE` uses the configured provider through Spring AI. Provider-neutral integration is
  retained, but a provider timeout, invalid output, or unavailable credential records a
  failed live attempt and never switches to replay.
- `REPLAY` uses a versioned, integrity-checked replay package. It performs no live model
  call and must produce deterministic normalized output for identical inputs.
- The attempt record exists before execution and captures mode, provider and model when
  applicable, prompt version, skill version, stream version, replay-package version,
  source and input integrity identifiers, timing, token or usage metadata when available,
  citation summary, output identity, status, and failure details.
- A successful attempt creates a new immutable revision. A failed attempt creates no
  successful revision, fabricated artifact, placeholder URL, or success event.
- Retries create new attempts linked by correlation identity; they do not overwrite the
  failed attempt.

## Consequences

- Local development and CI can run deterministically without claiming live AI execution.
- Live-provider failures become visible product states with testable recovery paths.
- Replay packages become governed inputs that need versioning, retention, and checksums.
- Provider, prompt, skill, and input provenance can be inspected from each revision.
- The current fixture fallback and fallback configuration require removal; this ADR does
  not claim that removal is complete.

## Supersedes

- Supersedes ADR 0008.
- Supersedes ADR-0009 while retaining its Spring AI provider-neutral integration choice.
- Amends ADR-0010: viewer analysis follows the same explicit attempt semantics.

## Related

- `specs/003-offer-generation/spec.md`
- `apps/api-spring/src/main/java/com/elcathon/offerengine/skill/`
