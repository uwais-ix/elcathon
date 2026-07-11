# Implementation Plan: Admin & Training Platform

**Branch**: `002-admin-training` | **Date**: 2026-07-08 | **Spec**: specs/002-admin-training/spec.md

> **Superseded**: This fixture-backed dual-frontend plan is historical. Do not implement new work
> from it. The approved architecture and migration plan are in
> [`003-offer-generation`](../003-offer-generation/plan.md).

## Summary

Add the complete admin/training backend and frontend: user management, domain/stream management, audit trail, feedback loops, interactive suggestions, and skill training. All admin APIs under /api/admin/. Both frontends get /admin/ sections.

## Technical Context

**Backend**: Spring Boot 3.3.5, new packages under com.elcathon.offerengine.admin
**Frontend**: New admin module with lazy routes in both Angular apps
**Database**: New tables: users, stream_versions, audit_logs, feedback, suggestions, training_data
**Pattern**: Admin controller/service/repository per domain, fixtures via SeedDataLoader

## Project Structure Additions

```text
apps/api-spring/src/main/java/com/elcathon/offerengine/
├── admin/
│   ├── model/
│   │   ├── User.java
│   │   ├── AuditLog.java
│   │   ├── Feedback.java
│   │   ├── Suggestion.java
│   │   └── TrainingData.java
│   ├── repository/
│   │   ├── UserRepository.java
│   │   ├── AuditLogRepository.java
│   │   ├── FeedbackRepository.java
│   │   ├── SuggestionRepository.java
│   │   └── TrainingDataRepository.java
│   ├── controller/
│   │   ├── AdminUserController.java
│   │   ├── AdminStreamController.java
│   │   ├── AuditController.java
│   │   ├── FeedbackController.java
│   │   ├── SuggestionController.java
│   │   └── TrainingController.java
│   ├── service/
│   │   ├── AuditService.java
│   │   ├── SuggestionEngine.java
│   │   └── FeedbackAggregator.java
│   └── dto/
│       ├── UserDto.java
│       ├── AuditLogDto.java
│       ├── FeedbackDto.java
│       └── SuggestionDto.java
├── common/
│   ├── AuditAspect.java      # @Auditable annotation + AOP
│   └── CurrentUserFilter.java # request-scoped user context

apps/frontend-vibe/src/app/
├── admin/
│   ├── admin.routes.ts
│   ├── pages/
│   │   ├── user-list/
│   │   ├── user-detail/
│   │   ├── stream-manager/
│   │   ├── audit-log/
│   │   ├── feedback/
│   │   └── training/
│   └── services/
│       └── admin.service.ts

apps/frontend-crafted/src/app/
├── admin/
│   ├── admin.routes.ts
│   ├── pages/
│   │   ├── admin-dashboard/
│   │   ├── user-list/
│   │   ├── audit-log/
│   │   └── feedback/
│   └── services/
│       └── admin.service.ts
```

## Migration V2

```sql
CREATE TABLE users (
    id UUID PRIMARY KEY,
    username VARCHAR(100) UNIQUE NOT NULL,
    email VARCHAR(255),
    role VARCHAR(50) NOT NULL DEFAULT 'Viewer',
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL
);

CREATE TABLE stream_versions (
    id UUID PRIMARY KEY,
    stream_id UUID REFERENCES streams(id),
    version INTEGER NOT NULL,
    config JSONB,
    changelog TEXT,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP NOT NULL
);

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY,
    timestamp TIMESTAMP NOT NULL,
    action VARCHAR(50) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id VARCHAR(255),
    user_id UUID REFERENCES users(id),
    details JSONB,
    ip_address VARCHAR(50)
);

CREATE TABLE feedback (
    id UUID PRIMARY KEY,
    run_id UUID REFERENCES stream_runs(id),
    artifact_id UUID REFERENCES artifacts(id),
    user_id UUID REFERENCES users(id),
    rating INTEGER CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at TIMESTAMP NOT NULL
);

CREATE TABLE suggestions (
    id UUID PRIMARY KEY,
    run_id UUID REFERENCES stream_runs(id),
    user_id UUID REFERENCES users(id),
    type VARCHAR(50) NOT NULL,
    content JSONB NOT NULL,
    relevance_score DOUBLE PRECISION,
    accepted BOOLEAN DEFAULT false,
    dismissed BOOLEAN DEFAULT false,
    created_at TIMESTAMP NOT NULL
);

CREATE TABLE training_data (
    id UUID PRIMARY KEY,
    skill_id VARCHAR(100) NOT NULL,
    version INTEGER NOT NULL,
    input_data JSONB NOT NULL,
    expected_output JSONB NOT NULL,
    submitted_by UUID REFERENCES users(id),
    status VARCHAR(20) DEFAULT 'pending',
    created_at TIMESTAMP NOT NULL
);
```

## Implementation Order

### Batch 1 - Backend Core (parallel)
- T001: Migration V2 + entities + repositories
- T002: AdminUserController + UserService
- T003: AdminStreamController (full CRUD + versioning)
- T004: AuditService + AuditAspect (AOP)
- T005: AuditController
- T006: Feedback entities + FeedbackController + FeedbackAggregator
- T007: SuggestionEngine + SuggestionController
- T008: TrainingController + TrainingData entities

### Batch 2 - Frontend Vibe Admin (parallel)
- T010: Admin routing + layout shell
- T011: User list + user detail pages
- T012: Stream manager page
- T013: Audit log page (filterable table)
- T014: Feedback page (per artifact)
- T015: Training page (upload + status)

### Batch 3 - Frontend Crafted Admin (parallel)
- T020: Admin dashboard + routing
- T021: User management pages
- T022: Audit log with visualization
- T023: Feedback overview panel

### Batch 4 - Tests & Integration
- T030: Backend tests for all admin controllers
- T031: Integration verification
- T032: GitNexus re-index

## Parallel Execution

```text
Worker 1 (backend admin):   T001 → T002-003 → T004-005 → T006-008
Worker 2 (vibe admin):      T010 → T011 → T012 → T013 → T014-015
Worker 3 (crafted admin):   T020 → T021 → T022 → T023
Worker 4 (tests):           T030 (after Worker 1)
```
