# IntelliJ IDEA Run Configurations

Open the project in IntelliJ. These `.run/*.xml` files are automatically detected as run configurations in the toolbar dropdown.

## Naming Convention

Format: `Category__Subcategory_Detail.xml`
- `__` (double underscore) between category and subcategory
- `_` (single underscore) for spaces within names

## Backend: Spring Boot (5)

| Configuration | ACTIVE_PROFILES | AI_PROVIDER | Notes |
|---------------|----------------|-------------|-------|
| `Backend: Local` | `local` | `fixture` | Default dev setup |
| `Backend: AI Ollama` | `local,ai` | `ollama` | Local LLM via Ollama |
| `Backend: AI OpenAI` | `local,ai` | `openai` | OpenAI API (set `OPENAI_API_KEY`) |
| `Backend: AI Fixture` | `local` | `fixture` | Explicit fixture override |
| `Backend: All Profiles` | `local,ai` | `fixture` | Activates every Spring profile with fixture provider |

Each backend runner also sets `SPRING_AI_PROVIDER` to match `AI_PROVIDER`, because the Java provider selector reads `spring.ai.provider`.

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
| `Docgen: FastAPI` | `uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8090` |
| `Docgen: Test All` | `uv run pytest -v --tb=short` |
| `Docgen: Deps Install` | `uv sync --all-extras` |

## Frontend: Vibe (4)

| Configuration | Command |
|---------------|-------------|
| `Frontend: Vibe Dev` | `pnpm start -- --host 0.0.0.0 --port 4200` |
| `Frontend: Vibe Build` | `pnpm build` |
| `Frontend: Vibe Install` | `pnpm install` |
| `Frontend: Vibe Test` | `pnpm test` |

## Frontend: Crafted (4)

| Configuration | Command |
|---------------|-------------|
| `Frontend: Crafted Dev` | `pnpm start -- --host 0.0.0.0` |
| `Frontend: Crafted Build` | `pnpm build` |
| `Frontend: Crafted Install` | `pnpm install` |
| `Frontend: Crafted Test` | `pnpm test` |

## Infra: Docker (5)

| Configuration | Action |
|---------------|--------|
| `Infra: Docker Up` | `docker compose up -d` (PostgreSQL + MinIO) |
| `Infra: Docker Up All Profiles` | `docker compose --profile optional up -d` (includes optional Ollama + Neo4j) |
| `Infra: Docker Down` | `docker compose down -v` (with volume cleanup) |
| `Infra: Docker Full Stack` | `docker compose -f docker-compose.full.yml up -d` |
| `Infra: Docker Logs` | `docker compose logs -f` |

## Root: Shell (6)

| Configuration | What it does |
|---------------|--------------|
| `Root: Start All` | Docker up + Spring Boot + Docgen + both frontends |
| `Root: Clean All` | Cleans backend target, frontend dist folders, and Docgen Python caches |
| `Root: Clean Install Backends` | Spring `clean install -DskipTests -q` + Docgen clean dependency sync |
| `Root: Build All` | Backend package + Docgen compile + both frontend builds |
| `Root: Test All` | Backend Maven tests + Docgen pytest |
| `Root: Git Status` | `git status` + `git log --oneline -5` |
