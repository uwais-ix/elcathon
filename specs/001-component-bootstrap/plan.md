# Implementation Plan: Elcathon Component Bootstrap

**Branch**: `001-component-bootstrap` | **Date**: 2026-07-08 | **Spec**: specs/001-component-bootstrap/spec.md
**Input**: Full-stack offer operating system MVP with 4 app components + infrastructure + CI/CD

## Summary

Build all component skeletons and a fixture-backed vertical slice for the offer stream workflow. Spring Boot owns the API and orchestration. FastAPI renders documents. Two Angular apps provide UI. PostgreSQL+pgvector stores truth. MinIO stores files. Docker Compose runs all dependencies. GitHub Actions runs CI.

## Technical Context

**Language/Version**: Java 21, Angular 21, Python 3.12, TypeScript 5.x
**Primary Dependencies**: Spring Boot 3.x, FastAPI, PrimeNG 21.x, pgvector, MinIO
**Storage**: PostgreSQL 16+pgvector (authoritative), MinIO/S3 (binary artifacts), Flyway migrations
**Testing**: JUnit 5 + Mockito (Java), pytest + httpx (Python), Jasmine + Playwright (Angular)
**Target Platform**: Linux (primary), WSL2/Windows (compatible)
**Project Type**: Multi-component web application (REST API + document microservice + 2 SPA frontends)
**Performance Goals**: N/A for Phase 1 scaffold — functional correctness only
**Constraints**: All local deps in Docker Compose; Java/Python/Node apps run natively for hot reload
**Scale/Scope**: Single-user admin workflow with fixture data; 0 real AI/RAG in Phase 1

## Constitution Check

| Gate | Status | Notes |
|------|--------|-------|
| I. Contract-First | ✅ PASS | All components share OpenAPI contract via Spring Boot |
| II. Component Boundaries | ✅ PASS | Spring Boot = public API, FastAPI = renderer only, Angular = direct calls |
| III. Runnable Skeleton First | ✅ PASS | Phase 1 builds skeleton before deep implementation |
| IV. Traceability | ✅ PASS | Artifacts traceable to run/version via seed data |
| V. Cross-Platform | ✅ PASS | Docker Compose + native apps pattern |

## Project Structure

### Source Code Layout

```text
apps/
├── api-spring/                    # Spring Boot Offer Engine
│   ├── pom.xml
│   ├── mvnw
│   └── src/
│       ├── main/java/com/elcathon/offerengine/
│       │   ├── OfferEngineApplication.java
│       │   ├── config/
│       │   │   ├── OpenApiConfig.java
│       │   │   ├── CorsConfig.java
│       │   │   ├── ObjectStorageConfig.java
│       │   │   └── FastApiClientConfig.java
│       │   ├── domain/
│       │   │   ├── model/
│       │   │   │   ├── Domain.java
│       │   │   │   └── Stream.java
│       │   │   ├── repository/
│       │   │   │   ├── DomainRepository.java
│       │   │   │   └── StreamRepository.java
│       │   │   └── controller/
│       │   │       └── StreamController.java
│       │   ├── run/
│       │   │   ├── model/
│       │   │   │   ├── StreamRun.java
│       │   │   │   ├── Resource.java
│       │   │   │   └── Artifact.java
│       │   │   ├── repository/
│       │   │   │   ├── StreamRunRepository.java
│       │   │   │   └── ResourceRepository.java
│       │   │   └── controller/
│       │   │       └── RunController.java
│       │   ├── skill/
│       │   │   └── FixtureSkillService.java
│       │   ├── export/
│       │   │   ├── ExportController.java
│       │   │   └── FastApiClient.java
│       │   └── common/
│       │       ├── SeedDataLoader.java
│       │       └── dto/
│       └── main/resources/
│           ├── application.yml
│           ├── application-local.yml
│           └── db/migration/
│               └── V1__init_schema.sql
├── docgen-fastapi/                # FastAPI Document Producer
│   ├── pyproject.toml
│   └── app/
│       ├── __init__.py
│       ├── main.py
│       ├── models.py
│       └── renderers/
│           ├── __init__.py
│           ├── xlsx_renderer.py
│           └── docx_renderer.py
├── frontend-vibe/                 # Angular PrimeNG MVP
│   ├── angular.json
│   ├── package.json
│   └── src/
│       ├── app/
│       │   ├── app.config.ts
│       │   ├── app.routes.ts
│       │   ├── pages/
│       │   │   ├── stream-list/
│       │   │   ├── stream-detail/
│       │   │   └── run-workspace/
│       │   └── shared/
│       └── index.html
└── frontend-crafted/              # Angular Polished Demo
    ├── angular.json
    ├── package.json
    └── src/
        ├── app/
        │   ├── app.config.ts
        │   ├── app.routes.ts
        │   └── pages/
        └── index.html

packages/
├── shared-fixtures/               # JSON contract fixtures
│   ├── package.json
│   └── fixtures/
│       ├── domains.json
│       ├── streams.json
│       ├── run.json
│       ├── artifacts.json
│       └── gates.json
└── theme-catppuccin/              # PrimeNG token preset
    ├── package.json
    └── src/
        └── preset.ts

infra/
└── compose/
    ├── docker-compose.yml
    ├── init-db.sql
    └── init-storage.sh

docs/
├── api-contract.md
├── architecture.md
├── local-development.md
├── runtime-topology.md
├── ci-cd.md
├── gitnexus.md
└── adr/
    └── 0005-provider-neutral-object-storage.md

.github/
└── workflows/
    ├── ci.yml
    └── wiki-sync.yml
```

## Implementation Phases

### Phase 0: Infrastructure
1. Docker Compose with PostgreSQL+pgvector, MinIO, optional Ollama/Neo4j
2. Database init SQL with pgvector extension
3. MinIO bucket init script
4. Taskfile.yml with all commands
5. .env.example

### Phase 1: Shared Fixtures
1. JSON fixture files for domains, streams, runs, artifacts, gates
2. Catppuccin PrimeNG token preset

### Phase 2: Spring Boot Backend
1. Maven project with Spring Boot 3.x, Java 21
2. JPA entities for Domain, Stream, StreamRun, Resource, Artifact
3. Flyway migration V1
4. REST controllers (Stream, Run, Export)
5. Seed data loader
6. S3-compatible storage adapter
7. FastAPI HTTP client stub
8. Fixture skill service

### Phase 3: FastAPI Docgen
1. FastAPI app with /health
2. Pydantic models
3. XLSX renderer (openpyxl)
4. DOCX renderer stub
5. /produce endpoint with manifest+checksum

### Phase 4: Frontend Vibe
1. Angular 21 + PrimeNG scaffold
2. Catppuccin theme via package
3. Stream list page
4. Run workspace shell
5. Upload panel
6. Artifact display
7. Gates + export panel

### Phase 5: Frontend Crafted
1. Angular 21 scaffold with SCSS
2. Polished shell layout
3. Stream workspace with source trace

### Phase 6: CI/CD
1. Path-aware GitHub Actions workflow
2. Backend build + test
3. Python lint + test
4. Angular build (both)
5. Docker Compose validation
6. Wiki sync

### Phase 7: Integration
1. E2E vertical slice test
2. GitNexus index
3. Documentation updates

## Research Needed

- Spring Boot 3.x best practices for JPA + pgvector
- S3-compatible storage adapter patterns (AWS SDK v2)
- PrimeNG 21.x theming API (Aura presets)
- Catppuccin color palette for design tokens
- FastAPI + openpyxl for XLSX generation
- GitHub Actions path filtering
