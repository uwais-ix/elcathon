# ADR 0004: Spec-First Adaptation

## Status

Accepted.

## Context

The MVP scope is broad: RAG, template intelligence, calculations, gates, exports, and two frontends. Building everything deeply before validating the demo path would waste time.

## Decision

Set up all component skeletons and contracts first. Then use SpecKit to refine the actual feature requirements before expanding implementation depth.

## Consequences

- Early work focuses on runnable structure and integration seams.
- Fixtures are acceptable before real AI/parsing depth.
- SpecKit becomes the mechanism for changing scope intentionally.
- The first vertical slice decides where to spend implementation effort.
