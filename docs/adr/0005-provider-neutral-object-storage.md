# ADR 0005: Provider-Neutral Object Storage

## Status

Accepted.

## Context

The project needs to store uploaded files (RFP PDFs, source documents) and generated exports (DOCX, XLSX, PDF). The storage backend should work identically in local development (MinIO), in cloud deployment (AWS S3, GCP GCS, or Azure Blob), and in on-premise S3-compatible storage.

The application code should not import MinIO-specific SDKs or hardcode any vendor's API.

## Decision

Use the **S3-compatible API contract** (AWS SDK v2 S3 client) as the application-facing interface. Configure it with:

- `endpoint` — pluggable base URL (MinIO local, S3, GCS XML API, etc.)
- `region` — always `us-east-1` for path-style compatibility
- `path-style-access` — `true` for MinIO, `false` for AWS S3
- `access-key` / `secret-key` — authentication

The infrastructure layer (Docker Compose) uses MinIO as the local implementation, but the Spring Boot app only sees the S3 interface.

## Consequences

- MinIO can be swapped for any S3-compatible provider by changing environment variables.
- Spring Boot uses `software.amazon.awssdk:s3` (AWS SDK v2) with no MinIO import in application code.
- Local MinIO requires `path-style-access: true` and bucket initialisation (handled by `init-storage.sh`).
- Presigned URLs are used for temporary direct access from frontends when needed.
- `.env.example` documents both the app-facing S3 variables and the MinIO bootstrap credentials for local use.
- The `ObjectStorageConfig.java` class wires the S3 client from environment properties.

## Related

- `.env.example`: `OBJECT_STORAGE_PROVIDER`, `OBJECT_STORAGE_ENDPOINT`, etc.
- `infra/compose/docker-compose.yml`: MinIO service + init container
- `infra/compose/init-storage.sh`: bucket creation
- `apps/api-spring/src/main/java/.../config/ObjectStorageConfig.java`
