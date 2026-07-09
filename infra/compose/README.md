# Full Stack Docker Compose

## Quick Start
```bash
docker compose -f infra/compose/docker-compose.full.yml up -d --build
```

## Services
| Service | URL | Description |
|---------|-----|-------------|
| PostgreSQL | localhost:55432 | Database with pgvector |
| MinIO API | http://localhost:9000 | Object storage |
| MinIO Console | http://localhost:9001 | Storage admin UI |
| API Spring | http://localhost:8080 | Offer Engine REST API (OpenAPI: /swagger-ui.html) |
| Docgen | http://localhost:8090 | Document renderer |
| Frontend Vibe | http://localhost:4200 | PrimeNG Angular app |
| Frontend Crafted | http://localhost:4201 | Polished Angular app |

## Commands
```bash
# Start everything
docker compose -f infra/compose/docker-compose.full.yml up -d --build

# Stop everything
docker compose -f infra/compose/docker-compose.full.yml down

# View logs
docker compose -f infra/compose/docker-compose.full.yml logs -f

# Reset everything (removes volumes)
docker compose -f infra/compose/docker-compose.full.yml down -v
```
