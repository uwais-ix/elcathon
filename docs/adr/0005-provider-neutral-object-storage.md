# ADR 0005: Provider-Neutral Object Storage

## Status

Accepted.

## Context

The initial architecture used MinIO in docs as the durable store for uploaded and generated binaries.  
For corporate environments, the runtime storage may be AWS S3, Azure Blob, GCS, or another S3-compatible provider, while local development should remain lightweight and predictable.

## Decision

Use provider-neutral object-storage language in architecture and application behavior.  
FastAPI is a renderer only and does not perform direct object-store writes by default.  
Spring Boot is the storage orchestration boundary and receives render bytes/manifest/checksum from FastAPI.

## Consequences

- Application configuration uses `OBJECT_STORAGE_*` variables for provider-facing settings.
- MinIO remains the local/CI reference implementation only, represented in compose/local runtime docs.
- Uploaded source and generated binaries are private and addressed via short-lived presigned URLs.
- Spring persists storage keys, provider, checksum, size, and lifecycle-relevant metadata in PostgreSQL.
- Checksum consistency between document generation and persisted metadata is mandatory.
- Storage policies must cover encryption in transit, encryption at rest, lifecycle/retention, and audit logging.
- Production providers and defaults are chosen from corporate standard; allowed set includes AWS S3, Azure Blob, and GCS-compatible stacks.
