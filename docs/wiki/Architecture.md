# Architecture

```text
frontend-vibe      \
frontend-crafted    -> Spring Boot Offer Engine -> PostgreSQL + pgvector
                                      |          -> Object Storage (S3-compatible)
                                      |          -> Spring AI or fixtures
                                      |          -> Python document producer
                                      |
                                      optional   -> Neo4j projection
```

## Phase 1 Decisions

- No gateway in Phase 1.
- Angular apps call Spring Boot directly.
- Spring Boot owns API, orchestration, state, AI/RAG, gates, and audit.
- PostgreSQL with pgvector is authoritative.
- Object Storage owns uploaded and generated binaries.
- FastAPI renders resolved documents only.
- FastAPI returns bytes/manifest/checksum to Spring and does not own storage writes by default.
- Neo4j is optional projection, not source of truth.

Detailed architecture: https://github.com/uwais-ix/elcathon/blob/main/docs/architecture.md

Decision index: https://github.com/uwais-ix/elcathon/blob/main/docs/adr

## First Vertical Slice

```text
seed domains and stream
  -> create stream run
  -> upload RFP metadata
  -> ingest fixture content
  -> run analysis skill with fixture fallback
  -> persist requirement/risk rows
  -> show rows in both Angular apps
  -> edit one row
  -> evaluate calculation graph fixture
  -> show gates
  -> call FastAPI to generate draft export
```
