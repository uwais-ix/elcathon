# ADR 0003: Hybrid Local Runtime

## Status

Accepted.

## Context

The project must run on Linux, WSL, and Windows. Docker bind mounts can make Java/Python/Angular hot reload slower or less reliable on Windows/WSL.

## Decision

Use Docker Compose for stateful dependencies and native hot reload for application processes.

## Consequences

- PostgreSQL, MinIO, optional Ollama, and optional Neo4j run consistently through Docker.
- Spring Boot, FastAPI, and Angular run natively for faster iteration.
- `Taskfile.yml` becomes the cross-platform command surface.
- An all-container demo profile may be added later, but it is not the default dev loop.
