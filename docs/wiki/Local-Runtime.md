# Local Runtime

## Model

Use Docker Compose for stateful services and native hot reload for apps.

```text
Docker:
  postgres + pgvector
  object-storage (MinIO local impl)
  optional ollama
  optional neo4j

Native:
  Spring Boot API
  FastAPI docgen
  Angular vibe
  Angular crafted
```

## Ports

| Component | URL |
| --- | --- |
| Spring API | `http://localhost:8080` |
| FastAPI docgen | `http://localhost:8090` |
| Angular vibe | `http://localhost:4200` |
| Angular crafted | `http://localhost:4201` |
| PostgreSQL | `localhost:55432` |
| Object Storage API | `http://localhost:9000` |
| Object Storage console | `http://localhost:9001` |
| Ollama | `http://localhost:11434` |
| Neo4j HTTP | `http://localhost:7475` |
| Neo4j Bolt | `bolt://localhost:7688` |

## Target Commands

```bash
task doctor
task env:init
task infra:up
task dev
task test
task urls
```

Until `Taskfile.yml` exists, use the manual commands in `docs/local-development.md`.

Detailed runtime docs:

- https://github.com/uwais-ix/elcathon/blob/main/docs/local-development.md
- https://github.com/uwais-ix/elcathon/blob/main/docs/runtime-topology.md
- https://github.com/uwais-ix/elcathon/blob/main/docs/windows-wsl-linux.md
