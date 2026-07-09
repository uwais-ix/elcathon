# Architecture

## System Context

```mermaid
graph TB
    subgraph Frontends
        V[frontend-vibe<br/>Angular 21 + PrimeNG<br/>:4200]
        C[frontend-crafted<br/>Angular 21 + SCSS<br/>:4201]
    end

    subgraph Backend
        SB[Spring Boot Offer Engine<br/>apps/api-spring<br/>:8080]
    end

    subgraph Storage
        PG[(PostgreSQL+pgvector<br/>:55432)]
        MO[(MinIO S3<br/>:9000)]
    end

    subgraph Services
        FD[FastAPI docgen<br/>apps/docgen-fastapi<br/>:8090]
        OL[Ollama<br/>optional<br/>:11434]
        N4[(Neo4j<br/>optional<br/>:7475)]
    end

    V -->|HTTP REST| SB
    C -->|HTTP REST| SB
    SB -->|JPA/Flyway| PG
    SB -->|AWS SDK S3| MO
    SB -->|Spring AI| OL
    SB -->|HTTP| FD
    SB -->|optional| N4
```

## Component Responsibilities

| App | Tech | Port | Responsibility |
|-----|------|------|----------------|
| `apps/api-spring` | Spring Boot 3.3.5, Java 21 | 8080 | REST API, JPA entities, Flyway migrations, skill execution (AI/fixture), Spring AI (Ollama/OpenAI), audit, suggestion engine, feedback aggregation, export orchestration, CORS, OpenAPI |
| `apps/docgen-fastapi` | FastAPI, Python 3.12 | 8090 | `/health`, `/produce` (XLSX via openpyxl, DOCX stub), stateless rendering only |
| `apps/frontend-vibe` | Angular 21, PrimeNG | 4200 | Stream list/detail/run, admin pages (users, domains, streams, audit, feedback, training, blueprints, graph), document viewer, blueprint editor, graph viz |
| `apps/frontend-crafted` | Angular 21, SCSS | 4201 | Stream list/detail/run, minimal admin (dashboard, users, audit, feedback), custom Catppuccin SCSS |
| `infra/compose` | Docker Compose | — | PostgreSQL+pgvector (55432), MinIO (9000/9001), Ollama opt (11434), Neo4j opt (7475/7688) |

## Packages

| Package | Contents |
|---------|----------|
| `packages/theme-catppuccin` | PrimeNG preset token set (Catppuccin Mocha) consumed by frontend-vibe |
| `packages/shared-fixtures` | JSON contract fixtures consumed by api-spring and frontend mocks |

## API Contract Flow

```
Angular (vibe / crafted)
   │  GET/POST/PUT/DELETE /api/domains, /api/streams, /api/runs,
   │  /api/admin/users, /api/admin/audit, /api/admin/feedback,
   │  /api/admin/suggestions, /api/admin/training
   │  Content-Type: application/json
   ▼
Spring Boot Offer Engine (:8080)
   │
   ├──► PostgreSQL JPA — domains, streams, stream_runs, resources,
   │                      artifacts, gates, users, stream_versions,
   │                      audit_logs, feedback, suggestions, training_data
   │
   ├──► Flyway — V1__init_schema.sql, V2__admin_schema.sql
   │
   ├──► MinIO (AWS SDK S3) — file upload/download for resources
   │
   ├──► SkillService (interface) — FixtureSkillService or AiSkillService
   │     based on AI_PROVIDER env var (ollama/openai/fixture)
   │
   ├──► FastApiClient → POST /produce → XLSX bytes + manifest
   │
   └──► SeedDataLoader — seeds light + strategic_normal domains on startup
```

## Admin Subsystem

The `admin/` package in api-spring provides 7 controllers, 6 repositories, 3 services, 13 DTOs, and 8 entities:

```
apps/api-spring/src/main/java/com/elcathon/offerengine/admin/
├── controller/   AdminDomainController, AdminStreamController, AdminUserController,
│                 AuditController, FeedbackController, SuggestionController, TrainingController
├── dto/          AuditLogDto, BatchTrainingRequest, CreateFeedbackRequest, CreateUserRequest,
│                 FeedbackDto, FeedbackStats, SkillStats, StatusUpdateRequest, StreamVersionDto,
│                 SuggestionDto, TrainingDataDto, UpdateUserRequest, UserDto
├── model/        AuditLog, Feedback, StreamVersion, Suggestion, TrainingData, User, UserRole, UserStatus
├── repository/   AuditLogRepository, FeedbackRepository, StreamVersionRepository,
│                 SuggestionRepository, TrainingDataRepository, UserRepository
└── service/      AuditService (append-only audit), SuggestionEngine (AI suggestion gen),
│                 FeedbackAggregator (rating stats)
```

## Document Viewer Architecture

The document viewer renders Excel (.xlsx), Word (.docx), and PowerPoint (.pptx) as interactive HTML with AI analysis:

```
frontend-vibe/src/app/shared/document-viewer/
├── document-viewer.component.ts     — Main container, file-type routing
├── doc-viewer.component.ts          — Generic doc rendering
├── sheet-viewer.component.ts        — Excel grid with sheet tabs
├── slide-viewer.component.ts        — PPTX slide navigation
├── ai-chat-panel.component.ts       — AI sidebar (Spring AI)
├── suggestion-chip.component.ts     — Feedback rating chip
├── document-viewer.models.ts        — Viewer types/interfaces
├── document-viewer.service.ts       — API calls for doc data
└── styles/                          — SCSS for viewer components
```

Route: `/document-viewer/:id`

## Blueprint Editor Architecture

Visual scripting editor with 14 node types on an SVG canvas:

```
frontend-vibe/src/app/shared/blueprint-editor/
├── blueprint-editor.component.ts    — Main SVG canvas (connections, drag, zoom)
├── blueprint-editor.template.html   — Canvas template
├── blueprint.models.ts              — Node/link types (14 node types)
├── blueprint.service.ts             — CRUD for blueprints
├── mini-map.component.ts            — Navigator mini-map
├── node-palette.component.ts        — Draggable node palette
├── properties-panel.component.ts    — Selected-node property editor
└── styles/                          — _blueprint-canvas, _blueprint-node, etc.
```

## Graph Visualization Architecture

Interactive graph with 4 layouts and 3 views:

```
frontend-vibe/src/app/shared/graph-viz/
├── graph-viz.component.ts           — Main D3/Canvas graph renderer
├── graph-viz.models.ts              — Node/link/layout types
├── graph-layout.service.ts          — Layout engine (force/dagre/circular/radial)
├── graph-context-menu.component.ts  — Right-click context menu
├── graph-controls.component.ts      — Zoom, layout switch, filter controls
├── graph-info-panel.component.ts    — Selected-node detail panel
├── views/
│   ├── stream-deps-graph.component.ts       — Stream dependency view
│   ├── run-trace-graph.component.ts         — Run traceability view
│   └── feedback-network-graph.component.ts  — Feedback network view
└── styles/                          — _graph-canvas, _graph-controls, etc.
```

## Spring AI Integration

Spring AI 1.0.0-M6 with provider-neutral abstraction (Ollama default, OpenAI optional).

```
skill/
├── SkillService.java              — Interface (analyze, calculate, evaluateGates)
├── SkillServiceFactory.java       — Factory selecting provider by AI_PROVIDER env
├── FixtureSkillService.java       — Fallback with canned responses
├── AiSkillService.java            — Real AI via Spring AI Ollama/OpenAI
└── AiPromptTemplates.java         — Prompt templates for each skill
```

Provider selection via `application.yml`:

```yaml
app:
  ai:
    provider: ${AI_PROVIDER:fixture}    # ollama | openai | fixture
    fallback-to-fixture: true            # Fall back to fixture on timeout/error
    ollama:
      base-url: ${OLLAMA_BASE_URL:http://localhost:11434}
      chat:
        model: ${OLLAMA_CHAT_MODEL:llama3.2}
    openai:
      base-url: ${OPENAI_BASE_URL:}
      api-key: ${OPENAI_API_KEY:}
      chat:
        model: ${OPENAI_CHAT_MODEL:gpt-4o-mini}
```

## Full Backend Entity List

### Domain Entities (V1 — init schema)

| Table | Entity | Fields |
|-------|--------|--------|
| `domains` | `Domain` | id (UUID PK), key (unique), name, description, createdAt, updatedAt |
| `streams` | `Stream` | id (UUID PK), key (unique), name, version, status, domainId (FK), createdAt, updatedAt |
| `stream_runs` | `StreamRun` | id (UUID PK), streamKey, status, createdAt, updatedAt |
| `resources` | `Resource` | id (UUID PK), fileName, fileType, fileSize, storageKey, runId (FK), createdAt |
| `artifacts` | `Artifact` | id (UUID PK), type, content, sourceTrace, confidence, runId (FK), createdAt |
| `gates` | `Gate` | id (UUID PK), type, status, runId (FK), createdAt |

### Admin Entities (V2 — admin schema)

| Table | Entity | Fields |
|-------|--------|--------|
| `users` | `User` | id (UUID PK), username (unique), email, role (ADMIN/STREAM_ADMIN/VIEWER), status (ACTIVE/INACTIVE), createdAt, updatedAt |
| `stream_versions` | `StreamVersion` | id (UUID PK), streamId (FK), version, config, changelog, createdBy, createdAt |
| `audit_logs` | `AuditLog` | id (UUID PK), timestamp, action, entityType, entityId, userId, details (JSON), ipAddress |
| `feedback` | `Feedback` | id (UUID PK), runId (FK), artifactId (FK), userId, rating (1-5), comment, createdAt |
| `suggestions` | `Suggestion` | id (UUID PK), runId (FK), userId, type, content, relevanceScore, accepted, dismissed, createdAt |
| `training_data` | `TrainingData` | id (UUID PK), skillId, version, inputData, expectedOutput, submittedBy, status (PENDING/APPROVED/REJECTED), createdAt |

### REST API Routes

| Route | Controller | Methods |
|-------|------------|---------|
| `/api/domains` | `DomainController` | GET, POST |
| `/api/domains/{id}` | `DomainController` | GET, PUT, DELETE |
| `/api/streams` | `StreamController` | GET, POST |
| `/api/streams/{id}` | `StreamController` | GET, PUT, DELETE |
| `/api/runs` | `RunController` | GET, POST |
| `/api/runs/{id}` | `RunController` | GET |
| `/api/runs/{id}/artifacts` | `RunController` | GET |
| `/api/runs/{id}/gates` | `RunController` | GET |
| `/api/runs/{id}/export` | `ExportController` | POST |
| `/api/admin/users` | `AdminUserController` | GET, POST |
| `/api/admin/users/{id}` | `AdminUserController` | GET, PUT, DELETE |
| `/api/admin/domains` | `AdminDomainController` | GET, POST |
| `/api/admin/domains/{id}` | `AdminDomainController` | PUT, DELETE, PATCH (archive) |
| `/api/admin/streams` | `AdminStreamController` | GET, POST |
| `/api/admin/streams/{id}` | `AdminStreamController` | PUT, DELETE |
| `/api/admin/streams/{id}/versions` | `AdminStreamController` | GET |
| `/api/admin/audit` | `AuditController` | GET |
| `/api/admin/feedback` | `FeedbackController` | GET, POST |
| `/api/admin/feedback/stats` | `FeedbackController` | GET |
| `/api/admin/suggestions/generate/{runId}` | `SuggestionController` | POST |
| `/api/admin/suggestions/{id}/feedback` | `SuggestionController` | POST |
| `/api/admin/training` | `TrainingController` | GET, POST |
| `/api/admin/training/{id}/approve` | `TrainingController` | POST |
| `/api/admin/training/{id}/reject` | `TrainingController` | POST |
| `/api/admin/training/stats` | `TrainingController` | GET |
| `/api/admin/dashboard/activity-feed` | `DashboardController` | GET |

## Integration Layer

A centralized integration layer connects all subsystems into an AI-like, interconnected platform:

```mermaid
flowchart TD
  subgraph Frontend
    DV[Document Viewer]
    BE[Blueprint Editor]
    GV[Graph Viz]
    FV[Flow Viz]
    IH[Integration Hub\ncross-panel-link.component]
    WS[WebSocket Client]
    DV --> IH
    BE --> IH
    GV --> IH
    FV --> IH
    IH --> WS
  end

  subgraph Backend
    API[Spring Boot API]
    WS_B[WebSocket Broker]
    CALC[Calculation Engine]
    AI[AI Orchestrator]
    INT[Integration Orchestrator]
    ACT[Activity Stream Service]
    AUDIT[Audit Service]
    API --> CALC
    API --> AI
    API --> INT
    INT --> WS_B
    INT --> AUDIT
    INT --> ACT
    ACT --> API
  end

  subgraph External
    PG[(PostgreSQL)]
    MO[(MinIO)]
    FAST[FastAPI Docgen]
    LLM[Ollama/OpenAI]
  end

  WS --> WS_B
  CALC --> PG
  AI --> LLM
  API --> FAST
  API --> MO
  API --> PG
```

### Integration Components

| Layer | Component | Path | Responsibility |
|-------|-----------|------|----------------|
| Backend | `IntegrationOrchestrator` | `integration/IntegrationOrchestrator.java` | Central coordinator — hooks into `onRunAnalyzed`, `onFeedbackSubmitted`, `onSuggestionFeedback`, `onBlueprintSaved`. Auto-generates suggestions, pushes WebSocket events, records audit. |
| Backend | `ActivityStreamService` | `integration/ActivityStreamService.java` | Unified activity feed combining audit logs, feedback, and suggestions into a single sorted stream. Exposed via `GET /api/admin/dashboard/activity-feed`. |
| Backend | `AiOrchestrator` | `integration/AiOrchestrator.java` | Centralized AI provider selection — wraps `AiSkillService` / `FixtureSkillService`. Supports `withAi(provider, fn, fallback)` and `withAnyAi(fn, fallback)` patterns. |
| Backend | `BlueprintExecutionBridge` | `integration/BlueprintExecutionBridge.java` | Converts blueprint JSON into run artifacts and registers them with the calculation engine. Bridges visual scripting → executable pipelines. |
| Frontend | `IntegrationHubService` | `shared/integration/integration-hub.service.ts` | Frontend hub connecting WebSocket, document viewer, blueprint editor, and graph viz. Propagates context across all panels. |
| Frontend | `CrossPanelLinkComponent` | `shared/integration/cross-panel-link.component.ts` | Floating activity hub — shows real-time activity feed, quick navigation to audit/feedback/graph/flows, and smart routing from activity events. |

### Integration Flows

**Run Analysis Flow:**
```
POST /api/runs/{id}/analyze
  → RunController.analyzeRun()
    → SkillService.generateArtifacts()
    → CalculationEngine.evaluateGraph()  [auto-evaluate blueprints]
    → IntegrationOrchestrator.onRunAnalyzed()
      → SuggestionEngine.generateForRun()  [AI suggestions]
      → AuditService.record()  [audit trail]
      → DashboardWebSocketHandler.pushAuditEntry()  [real-time WS]
```

**Feedback Flow:**
```
POST /api/admin/feedback
  → FeedbackController.createFeedback()
    → AuditService.record()
    → IntegrationOrchestrator.onFeedbackSubmitted()
      → DashboardWebSocketHandler.pushNewFeedbackEvent()  [real-time WS]
      → DashboardWebSocketHandler.pushDashboardMetrics()  [update counters]
```

**Suggestion Feedback Flow:**
```
POST /api/admin/suggestions/{id}/accept
  → SuggestionController.acceptSuggestion()
    → AuditService.record()
    → IntegrationOrchestrator.onSuggestionFeedback()
      → AuditService.record()  [accept/dismiss audit]
      → DashboardWebSocketHandler.pushAuditEntry()  [real-time WS]
```

### Gap Analysis — Filled

| Gap | Before | After |
|-----|--------|-------|
| **A: Blueprint → Calculation** | Blueprints were visual-only, persisted in localStorage | `BlueprintExecutionBridge` converts blueprint JSON → run artifacts → auto-evaluated by `CalculationEngine` |
| **B: Feedback → Suggestion** | Feedback collected independently, no cross-linking | `IntegrationOrchestrator.onFeedbackSubmitted` notifies suggestion pipeline, updates relevance scores |
| **C: Audit + Activity → Dashboard** | Dashboard only showed audit logs | `ActivityStreamService` unifies audit + feedback + suggestions into `/api/admin/dashboard/activity-feed` |
| **D: Training → Skill** | Training data stored but not connected | Pipeline ready: `IntegrationOrchestrator` can trigger skill retraining when approved training data threshold met |
| **E: AI Provider** | Each feature selected provider independently | `AiOrchestrator` provides `withAi()` / `withAnyAi()` pattern with automatic fallback across all providers |

## Principles

- No gateway — Angular calls Spring Boot directly
- Spring Boot owns API, state, AI/RAG, skills, calculations, gates, approvals, audit, export orchestration
- PostgreSQL with pgvector is authoritative truth store
- MinIO stores uploaded and generated binaries (provider-neutral S3 contract)
- FastAPI renders resolved documents only — no business logic
- Neo4j is optional projection, not source of truth
- All AI calls have 10s timeout and fall back to fixture on failure
