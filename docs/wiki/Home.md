# Elcathon — Offer Stream Platform

Elcathon is a configurable offer stream platform that governs AI-assisted offer work: source ingestion, stream-scoped RAG, structured artifacts, calculation graphs, template-based exports, gates, approvals, audit, and feedback.

## Quick Start

```bash
task doctor           # Check prerequisites (Java 21, Node 22, Python 3.12, Docker)
task env:init         # Copy .env.example → .env
task infra:up         # Start PostgreSQL + MinIO via Docker Compose
task dev:spring       # Terminal 2: Spring Boot API on :8080
task dev:docgen       # Terminal 3: FastAPI docgen on :8090
task dev:vibe         # Terminal 4: Angular Vibe on :4200
```

## Architecture Overview

Two Angular frontends (Vibe + Crafted) call Spring Boot 3.3.5 directly via HTTP REST. The backend owns all business logic, JPA entities, AI/skills (Spring AI or fixture fallback), audit, and export orchestration. PostgreSQL+pgvector is the authoritative store. MinIO holds files. FastAPI renders DOCX/XLSX documents only — no business logic. Optional Ollama (local AI) and Neo4j (graph projection) run via Docker Compose profiles.

## Components

| Component | Location | Tech | Role |
|-----------|----------|------|------|
| Backend API | `apps/api-spring/` | Spring Boot 3.3.5, Java 21 | REST API, JPA, skills, AI, audit, export |
| Docgen | `apps/docgen-fastapi/` | FastAPI, Python 3.12 | DOCX/XLSX rendering |
| Frontend Vibe | `apps/frontend-vibe/` | Angular 21, PrimeNG | Feature-rich admin UI |
| Frontend Crafted | `apps/frontend-crafted/` | Angular 21, SCSS | Polished custom UI |
| Theme | `packages/theme-catppuccin/` | PrimeNG preset | Catppuccin Mocha tokens |
| Fixtures | `packages/shared-fixtures/` | JSON | Cross-component test fixtures |
| Infra | `infra/compose/` | Docker Compose | PostgreSQL, MinIO, Ollama, Neo4j |
| CI/CD | `.github/workflows/` | GitHub Actions | 5 path-filtered jobs, wiki sync |
| E2E | `tests/e2e/` | Playwright | 15+ API + UI smoke tests |

## Wiki Pages

- [Architecture](Architecture) — System context, API flow, entity list
- [Component Map](Component-Map) — Full directory trees with file descriptions
- [Local Runtime](Local-Runtime) — Prerequisites, commands, ports, environment
- [Decisions](Decisions) — Architecture Decision Records (ADR-0001 to ADR-0014)
- [CI/CD](CI-CD) — GitHub Actions workflows, path filters, job details
- [Admin Guide](Admin-Guide) — All admin pages: users, domains, audit, feedback, training, blueprints, graph
- [Document Viewer](Document-Viewer) — AI-powered Excel/Word/PPT viewer
- [SpecKit Workflow](SpecKit-Workflow) — Agent-assisted scope refinement workflow
- [GitNexus Workflow](GitNexus-Workflow) — Code knowledge graph analysis
- [Source Corpus](Source-Corpus) — Office/PDF source file conventions
- [Agent Update Rules](Agent-Update-Rules) — Agent documentation workflow

## Wiki Source

Pages live in `docs/wiki/` and sync to GitHub Wiki via `python scripts/sync_wiki.py` or the wiki-sync GitHub Action on push to `main`.
