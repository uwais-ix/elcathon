# Docker Compose Runtime

`docker-compose.yml` runs PostgreSQL/pgvector, MinIO, and the bucket initializer. Start it with:

```bash
npm run infra:up
```

`docker-compose.full.yml` adds Spring Boot, the deterministic FastAPI renderer, and the canonical
Angular app:

```bash
npm run infra:full
docker compose -f infra/compose/docker-compose.full.yml logs -f
npm run infra:full:down
```

| Service | Address |
|---------|---------|
| PostgreSQL | `localhost:55432` |
| MinIO API | `http://localhost:9000` |
| MinIO console | `http://localhost:9001` |
| Spring Boot | `http://localhost:8080` |
| Renderer health | `http://localhost:8090/health` |
| Angular | `http://localhost:4200` |

Validate both topologies without starting containers with `npm run infra:check`.
