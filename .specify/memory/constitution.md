# Elcathon Constitution

## Core Principles

### I. Contract-First Vertical Slices

Every feature starts with the shared contract: request/response shape, fixture payload, persistence ownership, and UI consumption path. Spring Boot owns public API contracts in Phase 1. Angular apps and Python docgen must consume those contracts rather than inventing parallel DTOs.

### II. Component Boundaries Stay Explicit

Spring Boot is the public backend and orchestration layer. FastAPI is an internal document producer only. Angular apps call Spring Boot directly. PostgreSQL is the authoritative store, object storage owns binary artifacts, and Neo4j remains an optional projection. A new gateway, BFF, queue, graph write model, or AI runtime cannot be added without an ADR.
Spring Boot and FastAPI interact with object storage through a provider-neutral, S3-compatible contract. Storage ownership remains with PostgreSQL metadata; FastAPI returns bytes/manifest/checksum and Spring issues presigned URLs.

### III. Runnable Skeleton Before Deep Implementation

Phase 1 builds all component skeletons and one fixture-backed vertical slice before expanding depth. Real RAG, full document parsing, formula import, and advanced workflow rules are added only after SpecKit confirms they are needed for the demo.

### IV. Traceability And Quality Gates

Generated artifacts must be traceable to inputs, stream version, skill version, calculation graph, gate result, and export manifest. Tests must cover contract payloads and the first vertical slice before replacing fixtures with real integrations.

### V. Cross-Platform Local Runtime

The local runtime must work on Linux, WSL, and Windows. Stateful dependencies run in Docker Compose. Java, Python, and Angular apps run natively by default for fast hot reload. Committed fixture paths must be Windows-safe.

## Technology Constraints

- Java 21 and Spring Boot for `apps/api-spring`.
- Angular 21 for both frontends.
- PrimeNG and Catppuccin tokens for `apps/frontend-vibe`.
- FastAPI for `apps/docgen-fastapi`.
- PostgreSQL with pgvector as the authoritative database.
- Object storage (S3-compatible, provider-neutral), with MinIO as the local/CI implementation and corporate cloud target set selected by deployment policy (AWS S3 / Azure Blob / GCS).
- Optional Ollama and optional Neo4j profiles only.
- GitHub Actions is the Phase 1 CI/CD runner.
- SpecKit is the mechanism for changing scope and resolving ambiguity.
- GitNexus indexes the repo after scaffold and after large merges.

## Development Workflow

1. Update or create the relevant spec before changing scope.
2. Keep work in disjoint component lanes or worktrees.
3. Update owner docs and wiki source pages in the same commit when behavior changes.
4. Run the narrow component smoke check before integration.
5. Run the full local CI command before merge once component scaffolds exist.

## Governance

This constitution overrides ad hoc implementation preferences. Architecture changes require an ADR and updates to `docs/architecture.md`, `docs/wiki/Architecture.md`, and `/home/uwaisix/workspace/projects/elcathon/decisions.md` when the baseline changes.

Constitution changes must explain:

- which principle changed
- why the old rule blocked the project
- which docs, specs, or ADRs were updated
- which migration or cleanup task remains

**Version**: 1.0.0 | **Ratified**: 2026-07-08 | **Last Amended**: 2026-07-08
