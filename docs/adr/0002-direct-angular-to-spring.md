# ADR 0002: Direct Angular To Spring Boot

## Status

Accepted.

## Context

The project considered Spring Cloud Gateway and NestJS as a gateway/BFF layer.

## Decision

For Phase 1, both Angular apps call Spring Boot directly. No gateway is added.

## Consequences

- Fewer deployables.
- Less duplicated DTO mapping.
- Faster bootstrap.
- Spring Boot remains the single backend API owner.

A NestJS BFF can be added later if frontend-specific aggregation, mock speed, or WebSocket/SSE proxying becomes a real need.
