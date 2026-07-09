# Component Map

## `apps/api-spring` — Spring Boot Offer Engine

```
apps/api-spring/
├── pom.xml                                                # Maven: Spring Boot 3.3.5, Spring AI 1.0.0-M6, AWS SDK S3, Lombok, MapStruct
├── Dockerfile                                             # Multi-stage: maven build → temurin:21-jre
├── src/main/java/com/elcathon/offerengine/
│   ├── OfferEngineApplication.java                        # @SpringBootApplication entry point
│   ├── admin/
│   │   ├── controller/
│   │   │   ├── AdminDomainController.java                 # CRUD + archive/restore domains
│   │   │   ├── AdminStreamController.java                 # CRUD streams + version history
│   │   │   ├── AdminUserController.java                   # CRUD users (admin/stream_admin/viewer)
│   │   │   ├── AuditController.java                       # GET audit logs with filters
│   │   │   ├── FeedbackController.java                    # GET/POST feedback + stats
│   │   │   ├── SuggestionController.java                  # Generate + rate suggestions
│   │   │   └── TrainingController.java                    # CRUD training data + approve/reject
│   │   ├── dto/
│   │   │   ├── AuditLogDto.java                           # Audit log response DTO
│   │   │   ├── BatchTrainingRequest.java                  # Batch upload training data
│   │   │   ├── CreateFeedbackRequest.java                 # Feedback creation payload
│   │   │   ├── CreateUserRequest.java                     # User creation payload
│   │   │   ├── FeedbackDto.java                           # Feedback response DTO
│   │   │   ├── FeedbackStats.java                         # Aggregated rating stats
│   │   │   ├── SkillStats.java                            # Skill performance stats
│   │   │   ├── StatusUpdateRequest.java                   # Approve/reject request
│   │   │   ├── StreamVersionDto.java                      # Stream version response
│   │   │   ├── SuggestionDto.java                         # Suggestion response DTO
│   │   │   ├── TrainingDataDto.java                       # Training data response
│   │   │   ├── UpdateUserRequest.java                     # User update payload
│   │   │   └── UserDto.java                               # User response DTO
│   │   ├── model/
│   │   │   ├── AuditLog.java                              # @Entity: append-only audit trail
│   │   │   ├── Feedback.java                              # @Entity: user ratings (1-5)
│   │   │   ├── StreamVersion.java                         # @Entity: stream versioning
│   │   │   ├── Suggestion.java                            # @Entity: AI-generated suggestions
│   │   │   ├── TrainingData.java                          # @Entity: training records
│   │   │   ├── User.java                                  # @Entity: users with roles
│   │   │   ├── UserRole.java                              # Enum: ADMIN, STREAM_ADMIN, VIEWER
│   │   │   └── UserStatus.java                            # Enum: ACTIVE, INACTIVE
│   │   ├── repository/
│   │   │   ├── AuditLogRepository.java                    # JPA: find by date/action/entity/user
│   │   │   ├── FeedbackRepository.java                    # JPA: find by run/artifact/user, avg rating
│   │   │   ├── StreamVersionRepository.java               # JPA: find by stream ID
│   │   │   ├── SuggestionRepository.java                  # JPA: find by run/user
│   │   │   ├── TrainingDataRepository.java                # JPA: find by skill/status
│   │   │   └── UserRepository.java                        # JPA: find by username/email, search
│   │   └── service/
│   │       ├── AuditService.java                          # Append-only audit logging (detail JSON)
│   │       ├── FeedbackAggregator.java                    # Average rating, distribution stats
│   │       └── SuggestionEngine.java                      # AI suggestion generation + acceptance
│   ├── common/
│   │   ├── SeedDataLoader.java                            # Startup seed: domains, streams, users
│   │   └── dto/
│   │       ├── AnalyzeRequest.java                        # Skill analysis request
│   │       ├── ArtifactDto.java                           # Artifact response DTO
│   │       ├── CreateRunRequest.java                      # Run creation payload
│   │       ├── DomainDto.java                             # Domain response DTO
│   │       ├── ExportRequest.java                         # Export request payload
│   │       ├── ExportResponse.java                        # Export response DTO
│   │       ├── GateDto.java                               # Gate response DTO
│   │       ├── RegisterResourceRequest.java               # Resource upload payload
│   │       ├── RunDto.java                                # Run response DTO
│   │       └── StreamDto.java                             # Stream response DTO
│   ├── config/
│   │   ├── CorsConfig.java                                # CORS: localhost:4200,4201
│   │   ├── FastApiClientConfig.java                       # HTTP client for docgen :8090
│   │   ├── ObjectStorageConfig.java                       # S3 client for MinIO
│   │   └── OpenApiConfig.java                             # Swagger UI config
│   ├── domain/
│   │   ├── controller/
│   │   │   ├── DomainController.java                      # GET/POST/PUT/DELETE domains
│   │   │   └── StreamController.java                      # GET/POST/PUT/DELETE streams
│   │   ├── model/
│   │   │   ├── Domain.java                                # @Entity: offer domains
│   │   │   └── Stream.java                                # @Entity: configurable streams
│   │   └── repository/
│   │       ├── DomainRepository.java                      # JPA: find by key
│   │       └── StreamRepository.java                      # JPA: find by key/domain
│   ├── export/
│   │   ├── FastApiClient.java                             # HTTP POST /produce → docgen
│   │   └── controller/
│   │       └── ExportController.java                      # POST /runs/{id}/export
│   ├── run/
│   │   ├── controller/
│   │   │   └── RunController.java                         # CRUD runs + artifacts + gates
│   │   ├── model/
│   │   │   ├── Artifact.java                              # @Entity: skill output artifacts
│   │   │   ├── Gate.java                                  # @Entity: approval gates
│   │   │   ├── Resource.java                              # @Entity: uploaded resources
│   │   │   └── StreamRun.java                             # @Entity: stream run instances
│   │   └── repository/
│   │       ├── ArtifactRepository.java                    # JPA: find by run/type
│   │       ├── GateRepository.java                        # JPA: find by run
│   │       ├── ResourceRepository.java                    # JPA: find by run
│   │       └── StreamRunRepository.java                   # JPA: find by stream key
│   └── skill/
│       ├── AiPromptTemplates.java                         # Prompt templates for each skill
│       ├── AiSkillService.java                            # Spring AI Ollama/OpenAI implementation
│       ├── FixtureSkillService.java                       # Canned fixture response fallback
│       ├── SkillService.java                              # Interface: analyze/calculate/evaluateGates
│       └── SkillServiceFactory.java                       # Provider selection by AI_PROVIDER
├── src/main/resources/
│   ├── application.yml                                    # Server, datasource, JPA, AI, OpenAPI config
│   ├── db/migration/
│   │   ├── V1__init_schema.sql                            # domains, streams, stream_runs, resources, artifacts, gates
│   │   └── V2__admin_schema.sql                           # users, stream_versions, audit_logs, feedback, suggestions, training_data
└── src/test/java/com/elcathon/offerengine/
    ├── OfferEngineApplicationTests.java                   # Context load test
    ├── admin/
    │   ├── AdminUserControllerTest.java                   # User CRUD + validation
    │   ├── AuditControllerTest.java                       # Audit log queries
    │   └── FeedbackControllerTest.java                    # Feedback CRUD + stats
    ├── domain/
    │   ├── controller/
    │   │   ├── DomainControllerTest.java                  # Domain CRUD
    │   │   └── StreamControllerTest.java                  # Stream CRUD
    │   └── model/
    │       └── DomainTest.java                            # Domain entity validation
    ├── run/controller/
    │   └── RunControllerTest.java                         # Run lifecycle + artifacts + gates
    └── skill/
        └── FixtureSkillServiceTest.java                   # Fixture skill service
```

## `apps/docgen-fastapi` — FastAPI Document Producer

```
apps/docgen-fastapi/
├── pyproject.toml                                          # Python 3.12, FastAPI, openpyxl, ruff, pytest
├── Dockerfile                                              # python:3.12-slim → uvicorn
├── app/
│   ├── __init__.py
│   ├── main.py                                             # FastAPI app: /health, /produce (XLSX)
│   ├── models.py                                           # Pydantic: ProduceRequest, Manifest, ProduceResponse
│   └── renderers/
│       ├── __init__.py
│       ├── docx_renderer.py                                # DOCX generation stub
│       └── xlsx_renderer.py                                # XLSX generation via openpyxl
└── tests/
    ├── test_health.py                                      # GET /health returns ok
    ├── test_models.py                                      # Pydantic model validation
    ├── test_produce.py                                     # POST /produce returns rendered XLSX
    └── test_renderers.py                                   # XLSX renderer produces valid workbook
```

## `apps/frontend-vibe` — Angular PrimeNG Vibe

```
apps/frontend-vibe/
├── angular.json                                             # Angular 21, PrimeNG preset
├── package.json
├── Dockerfile                                               # Multi-stage: node:22 → nginx
├── nginx.conf                                               # SPA fallback routing
├── src/
│   ├── index.html
│   ├── main.ts
│   ├── styles.scss                                          # Global Catppuccin theme import
│   ├── environments/
│   │   ├── environment.ts                                   # Dev API URL
│   │   └── environment.prod.ts                              # Prod API URL
│   └── app/
│       ├── app.component.ts                                 # Root component
│       ├── app.config.ts                                    # App config (providers)
│       ├── app.routes.ts                                    # Routes: streams, admin, document-viewer
│       ├── pages/
│       │   ├── stream-list/stream-list.component.ts         # Browse domains and streams
│       │   ├── stream-detail/stream-detail.component.ts     # Stream config, skills, gates, versions
│       │   └── run-workspace/run-workspace.component.ts     # Interactive run workspace
│       ├── admin/
│       │   ├── admin-layout.component.ts                    # Admin layout with sidebar nav
│       │   ├── admin.routes.ts                              # Admin child routes
│       │   ├── models.ts                                    # Admin types: User, Domain, Stream, etc.
│       │   ├── services/admin.service.ts                    # HTTP client for admin API
│       │   └── pages/
│       │       ├── user-list/user-list.component.ts         # User admin table
│       │       ├── user-detail/user-detail.component.ts     # User edit form
│       │       ├── domains/domains.component.ts             # Domain CRUD
│       │       ├── streams/streams.component.ts             # Stream admin with versioning
│       │       ├── audit/audit.component.ts                 # Audit trail viewer
│       │       ├── feedback/feedback.component.ts           # Feedback + rating stats
│       │       ├── training/training.component.ts           # Training data management
│       │       ├── blueprints/
│       │       │   ├── blueprint-list.component.ts          # Blueprint list
│       │       │   └── blueprint-editor-page.component.ts   # Blueprint editor wrapper
│       │       └── graph/graph-page.component.ts            # Graph visualization wrapper
│       ├── services/api.service.ts                          # HTTP client for stream/run API
│       └── shared/
│           ├── blueprint-editor/
│           │   ├── blueprint-editor.component.ts            # SVG canvas with connections
│           │   ├── blueprint-editor.template.html           # Canvas HTML template
│           │   ├── blueprint.models.ts                      # 14 node types, link types
│           │   ├── blueprint.service.ts                     # Blueprint CRUD API
│           │   ├── mini-map.component.ts                    # Navigator mini-map
│           │   ├── node-palette.component.ts                # Draggable node palette
│           │   ├── properties-panel.component.ts            # Node property editor
│           │   └── styles/
│           │       ├── _blueprint-canvas.scss               # Canvas layout + zoom
│           │       ├── _blueprint-connections.scss          # Connection lines + arrows
│           │       ├── _blueprint-node.scss                 # Node styling (14 types)
│           │       └── _blueprint-palette.scss              # Palette panel styling
│           ├── document-viewer/
│           │   ├── document-viewer.component.ts             # Main viewer (file-type router)
│           │   ├── doc-viewer.component.ts                  # Generic doc rendering
│           │   ├── sheet-viewer.component.ts                # Excel grid with sheet tabs
│           │   ├── slide-viewer.component.ts                # PPTX slide viewer
│           │   ├── ai-chat-panel.component.ts               # AI analysis chat sidebar
│           │   ├── suggestion-chip.component.ts             # Feedback rating UI
│           │   ├── document-viewer.models.ts                # Viewer type definitions
│           │   ├── document-viewer.service.ts               # Document data API
│           │   └── styles/
│           │       ├── _index.scss                          # Viewer SCSS entry
│           │       ├── _document-viewer-theme.scss          # Viewer theme vars
│           │       ├── _excel-grid.scss                     # Sheet grid styling
│           │       └── _ai-panel.scss                       # AI chat panel styling
│           └── graph-viz/
│               ├── graph-viz.component.ts                   # D3/Canvas graph renderer
│               ├── graph-viz.models.ts                      # Node/link/layout types
│               ├── graph-layout.service.ts                  # 4 layouts: force/dagre/circular/radial
│               ├── graph-context-menu.component.ts          # Right-click context menu
│               ├── graph-controls.component.ts              # Zoom/layout/filter controls
│               ├── graph-info-panel.component.ts            # Selected-node detail panel
│               ├── index.ts                                 # Barrel export
│               ├── views/
│               │   ├── stream-deps-graph.component.ts       # Stream dependency view
│               │   ├── run-trace-graph.component.ts         # Run traceability view
│               │   └── feedback-network-graph.component.ts  # Feedback network view
│               └── styles/
│                   ├── _graph-theme.scss                    # Graph color theme
│                   ├── _graph-canvas.scss                   # Canvas layout
│                   ├── _graph-node.scss                     # Node styling
│                   ├── _graph-edge.scss                     # Edge/link styling
│                   └── _graph-controls.scss                 # Controls panel
```

## `apps/frontend-crafted` — Angular SCSS Crafted

```
apps/frontend-crafted/
├── angular.json                                             # Angular 21, no PrimeNG
├── package.json
├── Dockerfile                                               # Multi-stage: node:22 → nginx
├── nginx.conf                                               # SPA fallback routing
├── src/
│   ├── index.html
│   ├── main.ts
│   ├── styles.scss                                          # Custom Catppuccin SCSS
│   └── app/
│       ├── app.component.ts
│       ├── app.config.ts
│       ├── app.routes.ts
│       ├── pages/
│       │   ├── stream-list/stream-list.component.ts         # Browse streams with cards
│       │   ├── stream-detail/stream-detail.component.ts     # Stream detail
│       │   └── run-workspace/run-workspace.component.ts     # Run workspace
│       ├── admin/
│       │   ├── admin.routes.ts                              # Admin routes
│       │   ├── models.ts                                    # Admin types
│       │   ├── services/admin.service.ts                    # Admin API client
│       │   ├── styles/
│       │   │   ├── _admin-variables.scss                    # Admin SCSS vars (Catppuccin)
│       │   │   └── _admin-components.scss                   # Admin component styles
│       │   └── pages/
│       │       ├── dashboard/admin-dashboard.component.ts   # Admin dashboard
│       │       ├── user-list/admin-user-list.component.ts   # User table
│       │       ├── user-detail/admin-user-detail.component.ts # User edit
│       │       ├── audit/admin-audit-log.component.ts       # Audit log
│       │       └── feedback/admin-feedback.component.ts     # Feedback view
│       └── services/api.service.ts                          # Stream API client
```

## Packages

```
packages/
├── theme-catppuccin/
│   ├── package.json                                         # @primeuix/themes peer dep
│   └── src/preset.ts                                        # Catppuccin Mocha PrimeNG token preset (1186 lines)
└── shared-fixtures/
    └── ...                                                  # JSON contract fixtures
```

## Infrastructure

```
infra/compose/
├── docker-compose.yml               # Core: postgres+pgvector, minio, minio-init. Optional: ollama, neo4j
├── docker-compose.full.yml          # Full stack: adds api-spring, docgen, frontend-vibe, frontend-crafted
├── init-db.sql                      # CREATE EXTENSION vector
├── init-storage.sh                  # mc alias + mb bucket + policy
└── README.md                        # Compose usage docs
```

## CI/CD

```
.github/
├── dependabot.yml                   # Weekly updates: npm (x2), maven, pip, github-actions
└── workflows/
    ├── ci.yml                       # Path-filtered CI: backend, docgen, frontend-vibe, frontend-crafted, compose, docs
    └── wiki-sync.yml                # Push docs/wiki → GitHub Wiki on main
```

## E2E Tests

```
tests/e2e/
├── playwright.config.ts             # Playwright config (3 projects)
└── specs/
    ├── api-smoke.spec.ts            # 8 API smoke tests: domains, streams, runs, users, audit, feedback, suggestions
    ├── frontend-vibe-smoke.spec.ts  # 4 UI smoke tests: stream list, navigation, admin pages
    └── frontend-crafted-smoke.spec.ts # 3 UI smoke tests: streams, admin, users
```

## Scripts

```
scripts/
├── doctor.sh                        # Check prerequisites (Java, Node, Python, Docker, Task)
├── env-init.sh                      # Copy .env.example → .env if not exists
└── sync_wiki.py                     # Push docs/wiki → GitHub Wiki repo
```
