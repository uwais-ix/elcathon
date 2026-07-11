# Feature Specification: Admin & Training Platform

**Feature Branch**: `002-admin-training`
**Created**: 2026-07-08
**Status**: Superseded by `003-offer-generation`
**Input**: Admin/training section with user management, traceability, feedback loops, and interactive suggestions for the Offer Stream Platform

> This prototype specification is retained as history. Its dual-frontend administration,
> suggestion, and training assumptions are not an active delivery contract. Governed roles,
> stream versions, feedback-created candidate revisions, audit evidence, and release coverage are
> specified by [`003-offer-generation`](../003-offer-generation/spec.md).

## User Stories & Testing

### User Story 1 - Admin Manages Users and Roles (P1)

As a Stream Admin, I want to create, edit, and deactivate users with role-based permissions so that the right people have access to the right streams.

**Acceptance Scenarios**:
1. Admin creates a user with username, email, role (Admin/StreamAdmin/Viewer)
2. Admin edits user profile and changes role
3. Admin deactivates a user (soft delete)
4. User list is paginated and searchable
5. Roles control endpoint access

### User Story 2 - Admin Manages Domains and Streams (P1)

As a Stream Admin, I want full CRUD for domains and streams so I can configure the offer platform.

**Acceptance Scenarios**:
1. Admin creates a domain with key, name, description
2. Admin creates a stream under a domain with key, name, version
3. Admin edits stream configuration (version bump, status change)
4. Admin archives/deactivates a stream
5. Stream history shows all versions

### User Story 3 - System Records Full Audit Trail (P1)

As a Stream Admin, I want every operation recorded in an audit log so I can trace who did what and when.

**Acceptance Scenarios**:
1. Every CRUD operation creates an audit entry
2. Audit entries show: action, entity type, entity ID, user, timestamp, details, IP
3. Audit log is paginated, filterable by date/action/user/entity
4. Audit log cannot be deleted or modified (append-only)

### User Story 4 - User Provides Feedback on Artifacts (P2)

As a Stream Admin, I want to rate and comment on generated artifacts so the system can learn what's good.

**Acceptance Scenarios**:
1. User can rate artifacts (thumbs up/down, 1-5 stars)
2. User can add text comments to artifacts
3. Feedback is linked to the artifact, run, and user
4. Feedback history is visible per artifact
5. Aggregate feedback scores are displayed

### User Story 5 - System Suggests Improvements (P2)

As a Stream Admin, I want the system to suggest improvements based on past feedback and patterns so I work more efficiently.

**Acceptance Scenarios**:
1. System suggests relevant templates based on stream type
2. System suggests artifact improvements based on past feedback
3. System suggests reviewers/approvers based on history
4. Suggestions show relevance score and reasoning
5. Admin can accept/dismiss suggestions (trains the model)

### User Story 6 - Admin Trains Skills (P3)

As a Stream Admin, I want to train skills with labeled data so the AI improves over time.

**Acceptance Scenarios**:
1. Admin views skill performance metrics
2. Admin provides corrected examples for training
3. Training data is versioned and traceable
4. Skill quality scores improve with more training data

## Requirements

### Functional Requirements

- **FR-001**: System MUST support CRUD for User accounts with roles: Admin, StreamAdmin, Viewer
- **FR-002**: System MUST support CRUD for Domains
- **FR-003**: System MUST support CRUD for Streams with versioning
- **FR-004**: System MUST record all mutating operations in an append-only audit log
- **FR-005**: Audit log MUST include: timestamp, action, entity type, entity ID, user, details, IP address
- **FR-006**: System MUST allow feedback (rating + comment) on artifacts per run
- **FR-007**: System MUST aggregate feedback scores per artifact type
- **FR-008**: System MUST generate contextual suggestions based on stream configuration and history
- **FR-009**: System MUST track suggestion acceptance/rejection for reinforcement learning
- **FR-010**: System MUST support training data upload for skill improvement
- **FR-011**: System MUST version training data and link it to skill versions
- **FR-012**: All admin endpoints MUST be under /api/admin/ namespace
- **FR-013**: Admin UI MUST be accessible via both frontends at /admin/ route

### Key Entities

- **User**: id, username, email, role (Admin/StreamAdmin/Viewer), status (active/inactive), createdAt, updatedAt
- **Domain**: id, key, name, description, status, createdAt, updatedAt
- **Stream**: id, key, name, version, status, domainId, config (JSON), createdAt, updatedAt
- **StreamVersion**: id, streamId, version, config (JSON), changelog, createdBy, createdAt
- **AuditLog**: id, timestamp, action (CREATE/UPDATE/DELETE/VIEW/EXPORT), entityType, entityId, userId, details (JSON), ipAddress
- **Feedback**: id, runId, artifactId, userId, rating (1-5), comment, createdAt
- **Suggestion**: id, runId, userId, type (template/artifact/reviewer), content (JSON), relevanceScore, accepted (boolean), dismissed (boolean), createdAt
- **TrainingData**: id, skillId, version, input (JSON), expectedOutput (JSON), submittedBy, status, createdAt

## Success Criteria

- **SC-001**: Admin can manage 1000+ users with pagination under 200ms
- **SC-002**: Full audit trail with 100k+ entries, filterable in under 500ms
- **SC-003**: Feedback capture adds <50ms overhead to artifact operations
- **SC-004**: Suggestions are generated in under 1 second
- **SC-005**: Training pipeline supports batch upload of 10k+ records
- **SC-006**: All admin features work in both frontends from the same API

## Assumptions

- No authentication middleware yet — roles are stored but not enforced by Spring Security in Phase 1
- Audit log uses database table (not external service) for Phase 1
- Suggestions are rule-based + feedback-weighted, not ML-model-based in Phase 1
- Training data is stored and versioned but not automatically consumed by AI pipeline in Phase 1
- Admin UI is a new section in both frontends under /admin/ route
