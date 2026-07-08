# Feature Specification: Elcathon Component Bootstrap

**Feature Branch**: `001-component-bootstrap`
**Created**: 2026-07-08
**Status**: Draft
**Input**: Build full Elcathon component scaffold: Spring Boot backend, FastAPI docgen, Angular frontends, infrastructure, and CI/CD

## User Stories & Testing

### User Story 1 - Stream Admin Runs Infrastructure (P1)

As a Stream Admin, I want to start the local infrastructure (PostgreSQL, MinIO) with one command so I can run the full stack locally.

**Why this priority**: All other components depend on infrastructure being available. This is the foundational layer.

**Independent Test**: `docker compose -f infra/compose/docker-compose.yml up -d` starts PostgreSQL on 55432 and MinIO on 9000/9001. Health checks pass.

**Acceptance Scenarios**:
1. **Given** Docker is installed, **When** I run `task infra:up`, **Then** PostgreSQL responds on port 55432 and MinIO responds on port 9000
2. **Given** infra is running, **When** I run `task infra:reset`, **Then** all data volumes are recreated fresh
3. **Given** infra is running, **When** I run `task doctor`, **Then** all prerequisites (Java 21, Node, pnpm, Python 3.12, Docker) are confirmed available

### User Story 2 - Stream Admin Browses Streams (P1)

As a Stream Admin, I want to see a list of configured offer streams with their domains so I can select which stream to work in.

**Why this priority**: This is the entry point of the entire application. Both frontends and the backend need this to prove the end-to-end flow.

**Independent Test**: Opening the app shows a page listing seeded streams (e.g., `light_maintenance_response`) with their domain. No authentication required in Phase 1.

**Acceptance Scenarios**:
1. **Given** the backend is running with seed data, **When** I navigate to the app root, **Then** I see a list of streams with name, domain, and version
2. **Given** the stream list is displayed, **When** I click on a stream, **Then** I navigate to that stream's detail view
3. **Given** the backend has no seed data, **When** I navigate to the app root, **Then** I see an empty state with guidance to seed data

### User Story 3 - Stream Admin Creates and Views a Stream Run (P1)

As a Stream Admin, I want to create a new stream run, upload a source document, and see generated artifacts so I can evaluate the AI-assisted offer workflow.

**Why this priority**: This is the core vertical slice that proves the entire architecture works end-to-end.

**Independent Test**: I can create a run, upload a fixture document, see analysis rows appear, view gate results, and trigger an export.

**Acceptance Scenarios**:
1. **Given** I am viewing a stream, **When** I click "New Run", **Then** a run is created with a unique ID and I enter the run workspace
2. **Given** I am in the run workspace, **When** I upload a PDF/document, **Then** the document appears in the resources panel with a processing indicator
3. **Given** a document is uploaded, **When** analysis completes (fixture-backed), **Then** artifact rows appear in the analysis panel with source traces
4. **Given** artifact rows exist, **When** I edit a row value, **Then** calculations update and gate results refresh
5. **Given** all gates pass, **When** I click "Export", **Then** a generated document is produced and available for download

### User Story 4 - Developer Runs CI Checks (P2)

As a developer, I want CI to run when I push code so I know nothing is broken.

**Why this priority**: Multiple developers/agents will work on this. CI catches regressions early.

**Independent Test**: Pushing to any component directory triggers the correct build and test jobs.

**Acceptance Scenarios**:
1. **Given** I push a change to `apps/api-spring/`, **When** CI runs, **Then** Maven builds and tests execute for the backend only
2. **Given** I push a change to `apps/frontend-vibe/`, **When** CI runs, **Then** Angular build and lint execute for the vibe frontend only
3. **Given** I push any change, **When** CI runs, **Then** Docker Compose configuration is validated

## Requirements

### Functional Requirements

- **FR-001**: System MUST start infrastructure (PostgreSQL 16+pgvector, MinIO) via single Docker Compose command
- **FR-002**: System MUST expose a Spring Boot REST API on port 8080 with OpenAPI documentation
- **FR-003**: System MUST serve seed domain and stream data from the backend via REST endpoints
- **FR-004**: System MUST support creating a stream run with a unique identifier
- **FR-005**: System MUST accept document upload metadata (file name, type, size) to Spring Boot
- **FR-006**: System MUST store uploaded files in object storage via S3-compatible provider-neutral contract
- **FR-007**: System MUST return fixture-backed artifact rows when a run's analysis is triggered
- **FR-008**: System MUST expose a FastAPI `/produce` endpoint that generates XLSX documents from resolved render payloads and returns bytes, manifest, and checksum
- **FR-009**: System MUST display gates (approval check results) with pass/fail status for each gate
- **FR-010**: System MUST support triggering an export that calls FastAPI and returns the generated document
- **FR-011**: System MUST auto-generate OpenAPI spec and make it available at `/v3/api-docs`
- **FR-012**: Angular frontend-vibe MUST display stream list, run workspace, artifact rows, gates, and export trigger using PrimeNG components with Catppuccin theme

### Key Entities

- **Domain**: A top-level category grouping streams (e.g., `light`, `strategic_normal`). Has name, key, description.
- **Stream**: A configurable offer workflow within a domain. Has key, name, version, status, domain reference.
- **StreamRun**: A single execution of a stream for one opportunity. Has ID, stream reference, status, creation date.
- **Resource**: An uploaded source document attached to a run. Has file metadata, storage reference, upload date.
- **Artifact**: An AI-generated analysis row produced during a run. Has type, content, source trace, confidence.
- **Gate**: A quality check on run outputs. Has type, status (pass/fail/pending), evaluated artifact references.
- **Export**: A generated document from run outputs. Has format, status, storage reference, manifest.

## Success Criteria

### Measurable Outcomes

- **SC-001**: A new developer can go from `git clone` to running the full app in under 15 minutes with 3 commands: `task infra:up && task dev && echo "ready"`
- **SC-002**: Both frontends display data from the same backend API without any frontend-specific API changes
- **SC-003**: The full vertical slice (create run → upload → analyze → view gates → export) completes successfully with fixture data
- **SC-004**: CI completes for all four components in under 10 minutes total
- **SC-005**: All generated documents are traceable to their source run, stream version, and analysis artifacts

## Assumptions

- PostgreSQL with pgvector extension is used as the authoritative database
- MinIO is used as the local S3-compatible object storage implementation
- FastAPI returns rendered document bytes + manifest + checksum; Spring Boot handles storage persistence
- Authentication is out of scope for Phase 1 — all endpoints are public
- Angular apps call Spring Boot directly (no BFF/gateway in Phase 1)
- Fixture data backs AI analysis, document parsing, and calculations until real integrations replace them
- All developers have Docker, Java 21, Node.js 20+, pnpm, and Python 3.12+ or uv installed
- The `.env.example` file documents all required environment variables
