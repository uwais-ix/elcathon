# ADR 0001: GitHub Private Monorepo

## Status

Accepted.

## Context

The MVP needs Spring Boot, FastAPI, two Angular apps, shared contracts, local infrastructure, CI, and docs. The API and data model will change quickly during early development.

## Decision

Use one private GitHub monorepo for Phase 1.

## Consequences

- Easier contract changes across backend and frontends.
- One CI workflow can validate all components.
- GitNexus uses one repo index.
- Component boundaries must be enforced by docs, packages, and worktree write scopes.

Split into multiple repos only if deployment or team ownership makes the monorepo painful.
