# IntelliJ IDEA Run Configurations

Open the project in IntelliJ. These `.run/*.xml` files are automatically detected as run configurations in the toolbar dropdown.

## Naming Convention

Format: `Category__Subcategory_Detail.xml`
- `__` (double underscore) between category and subcategory
- `_` (single underscore) for spaces within names

## Backend: Spring Boot (4)

| Configuration | ACTIVE_PROFILES | AI_PROVIDER | Notes |
|---------------|----------------|-------------|-------|
| `Backend: Local` | `local` | `fixture` | Default dev setup |
| `Backend: AI Ollama` | `local,ai` | `ollama` | Local LLM via Ollama |
| `Backend: AI OpenAI` | `local,ai` | `openai` | OpenAI API (set `OPENAI_API_KEY`) |
| `Backend: AI Fixture` | `local` | `fixture` | Explicit fixture override |

## Backend: Maven Build (5)

| Configuration | Command |
|---------------|---------|
| `Backend: Clean Install` | `clean install -DskipTests -q` |
| `Backend: Compile` | `compile -q` |
| `Backend: Package (Skip Tests)` | `package -DskipTests -q` |
| `Backend: Test All` | `test -B` |
| `Backend: Test Single` | `test -Dtest=ClassName -B` (edit class name) |

## Docgen: Python (3)

| Configuration | Command |
|---------------|---------|
| `Docgen: FastAPI` | uvicorn `app.main:app --reload --port 8090` |
| `Docgen: Test All` | `pytest -v --tb=short` |
| `Docgen: Deps Install` | `pip install -e ".[dev]" --quiet` |

## Frontend: Vibe (4)

| Configuration | NPM Command |
|---------------|-------------|
| `Frontend: Vibe Dev` | `npm run start -- --port 4200` |
| `Frontend: Vibe Build` | `npm run build` |
| `Frontend: Vibe Install` | `npm install --legacy-peer-deps` |
| `Frontend: Vibe Test` | `npm test` |

## Frontend: Crafted (4)

| Configuration | NPM Command |
|---------------|-------------|
| `Frontend: Crafted Dev` | `npm run start -- --port 4201` |
| `Frontend: Crafted Build` | `npm run build` |
| `Frontend: Crafted Install` | `npm install --legacy-peer-deps` |
| `Frontend: Crafted Test` | `npm test` |

## Infra: Docker (4)

| Configuration | Action |
|---------------|--------|
| `Infra: Docker Up` | `docker compose up -d` (PostgreSQL + MinIO) |
| `Infra: Docker Down` | `docker compose down -v` (with volume cleanup) |
| `Infra: Docker Full Stack` | `docker compose -f docker-compose.full.yml up -d` |
| `Infra: Docker Logs` | `docker compose logs -f` |

## Root: Shell (3)

| Configuration | What it does |
|---------------|--------------|
| `Root: Start All` | Docker up + Spring Boot + uvicorn + ng serve |
| `Root: Test All` | Maven test + pytest |
| `Root: Git Status` | `git status` + `git log --oneline -5` |
