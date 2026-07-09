# Admin Guide

## Overview

The admin section provides stream management, user management, audit trail, feedback analysis, training, blueprint editing, and graph visualization. All admin pages are under the `/admin/` route.

Both frontends have admin pages. Vibe (PrimeNG) has all 9 admin pages. Crafted has a subset (dashboard, users, audit, feedback).

## Access

- **Vibe**: `http://localhost:4200/admin/users`
- **Crafted**: `http://localhost:4201/admin/dashboard`

## Pages

### Dashboard (`/admin/dashboard`)
- Overview cards (users, streams, runs, feedback count)
- Quick links to all admin sections
- **Crafted only** — Vibe uses the admin layout sidebar instead

### User Management (`/admin/users`, `/admin/users/:id`)

**Backend:** `AdminUserController` — `User` entity with roles

- CRUD users with 3 roles:
  - `ADMIN` — full system access
  - `STREAM_ADMIN` — stream/domain management
  - `VIEWER` — read-only access
- Search by username or email
- Soft-delete via status toggle (`ACTIVE` / `INACTIVE`)
- Fields: username (unique), email, role, status, createdAt, updatedAt
- **Vibe**: user-list (p-table with search), user-detail (form)
- **Crafted**: admin-user-list (custom table), admin-user-detail (form)

**API:** `GET/POST /api/admin/users`, `GET/PUT/DELETE /api/admin/users/{id}`

### Domain Management (`/admin/domains`)

**Backend:** `AdminDomainController` — `Domain` entity

- List all domains (light, strategic_normal, etc.)
- Create/edit domains (key, name, description)
- Archive/restore domains
- **Vibe only**

**API:** `GET/POST /api/admin/domains`, `PUT/DELETE /api/admin/domains/{id}`, `PATCH archive`

### Stream Management (`/admin/streams`, `/admin/streams/{id}/versions`)

**Backend:** `AdminStreamController` — `Stream`, `StreamVersion` entities

- CRUD streams with versioning
- Version history with changelog
- Each version stores full config as JSON
- **Vibe only**

**API:** `GET/POST /api/admin/streams`, `PUT/DELETE /api/admin/streams/{id}`, `GET /api/admin/streams/{id}/versions`

### Audit Log (`/admin/audit`)

**Backend:** `AuditController` — `AuditLog` entity, `AuditService`

- Append-only audit trail
- Filters: date range, action, entity type, user
- Expand entries to see full JSON details
- Actions recorded: CREATE, UPDATE, DELETE, ARCHIVE, RESTORE, LOGIN, EXPORT
- Both Vibe and Crafted have audit pages

**API:** `GET /api/admin/audit` (with query params: action, entityType, userId, startDate, endDate)

### Feedback (`/admin/feedback`)

**Backend:** `FeedbackController` — `Feedback` entity, `FeedbackAggregator`

- View all user feedback
- Per-artifact rating stats: average rating, distribution
- Filter by run, artifact, or user
- Both Vibe and Crafted have feedback pages

**API:** `GET/POST /api/admin/feedback`, `GET /api/admin/feedback/stats`

### Training (`/admin/training`)

**Backend:** `TrainingController` — `TrainingData` entity

- Upload training data batches (`BatchTrainingRequest`)
- List training records by skill or status
- Approved/reject records
- Skill statistics (count by status per skill)
- **Vibe only**

**API:** `GET/POST /api/admin/training`, `POST /api/admin/training/{id}/approve`, `POST /api/admin/training/{id}/reject`, `GET /api/admin/training/stats`

### Blueprint Editor (`/admin/blueprints`)

**Backend:** `SuggestionController` / `SuggestionEngine` (backend data) — **Vibe shared component**

Pages: `blueprint-list`, `blueprint-editor-page`

- Visual scripting with 14 node types on SVG canvas
- Drag-drop nodes from palette
- Connect nodes with links
- Mini-map navigator
- Properties panel for selected nodes
- Save/load blueprints
- See [Architecture](Architecture#blueprint-editor-architecture) for component details

### Graph Views (`/admin/graph`)

**Backend:** Various — **Vibe shared component**

Pages: `graph-page`

Three graph views:
1. **Stream Dependencies** — dependency graph between streams
2. **Run Traceability** — trace artifacts/gates through a run
3. **Feedback Network** — feedback relationships between users/artifacts

Four layouts: force-directed, dagre (hierarchical), circular, radial
See [Architecture](Architecture#graph-visualization-architecture) for component details

## API Client

Both frontends use an `admin.service.ts` at `src/app/admin/services/` that wraps all admin API calls with typed methods.
