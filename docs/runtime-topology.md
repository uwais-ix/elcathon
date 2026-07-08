# Runtime Topology

## Phase 1 Runtime

```mermaid
flowchart LR
  Browser[Browser]
  Vibe[Vibe Angular :4200]
  Crafted[Crafted Angular :4201]
  API[Spring Boot API :8080]
  Docgen[FastAPI Docgen :8090]
  Pg[(Postgres/pgvector :55432)]
  Minio[(MinIO :9000/:9001)]
  Ollama[(Ollama :11434)]
  Neo[(Neo4j :7475/:7688)]

  Browser --> Vibe
  Browser --> Crafted
  Vibe --> API
  Crafted --> API
  API --> Pg
  API --> Minio
  API --> Docgen
  API -. demo profile .-> Ollama
  API -. projection profile .-> Neo
  Docgen --> Minio
```

## Host Ports

| Component | Host Port | Notes |
| --- | ---: | --- |
| Spring Boot | 8080 | Public backend API for local dev |
| FastAPI | 8090 | Internal document producer |
| Angular vibe | 4200 | PrimeNG MVP |
| Angular crafted | 4201 | Polished demo |
| PostgreSQL | 55432 | Avoids collision with local 5432 |
| MinIO API | 9000 | S3-compatible API |
| MinIO console | 9001 | Browser console |
| Ollama | 11434 | Optional demo AI |
| Neo4j HTTP | 7475 | Optional, avoid common 7474 |
| Neo4j Bolt | 7688 | Optional, avoid shared memory Neo4j on 7687 |

## Container Addressing

Apps running natively use `localhost` ports from `.env`.

Containers use service names:

```text
postgres:5432
minio:9000
ollama:11434
neo4j:7687
```

Spring Boot should be configurable for both host-native and containerized mode.

## Profiles

```text
local-minimal:
  postgres, minio

local-ai:
  postgres, minio, ollama

local-graph:
  postgres, minio, neo4j

local-all:
  postgres, minio, ollama, neo4j
```

## Integration Rule

Browser apps call Spring Boot only. FastAPI, MinIO, PostgreSQL, Ollama, and Neo4j are internal dependencies from the browser perspective.
