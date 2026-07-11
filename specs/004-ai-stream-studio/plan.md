# Implementation Plan: AI Stream Studio And Offer Dashboard

**Branch**: `004-stream-studio` | **Date**: 2026-07-11 | **Spec**: `spec.md`

## Summary

Extract a Stream Studio capability inside the existing Spring process, keeping published definitions
in the authoritative relational ledger. Add immutable template/configuration-proposal evidence, a
sanitized profile-derived AI runtime catalog, typed draft validation, cross-stream duplication, guided
Angular editing and previews, a shared offer dashboard/navigation shell, and global contextual help.

## Technical Context

**Language/Version**: Java 21, TypeScript with Angular 21, SQL/Flyway, Python 3.12 unchanged
**Primary Dependencies**: Spring Boot MVC/JDBC/Security, Jackson, Apache POI/PDFBox, Angular signals and typed reactive forms, PrimeIcons, Playwright
**Storage**: PostgreSQL authoritative ledger, pgvector unchanged, S3-compatible immutable template bytes
**Testing**: JUnit/Spring MockMvc, native PostgreSQL Playwright E2E, Angular Vitest, existing release gate
**Target Platform**: Canonical web application; Linux and CI target, Windows/WSL command parity documented
**Project Type**: Existing monorepo web application
**Constraints**: no browser secrets, arbitrary execution, AI fallback, mutable published definitions, second frontend, or new runtime service
**Public Contracts**: canonical `specs/003-offer-generation/contracts/public-api.yaml` plus this feature contract; generated TypeScript client
**Canonical UI**: `apps/frontend-vibe` only
**AI Execution**: explicit LIVE/REPLAY configuration design attempts; success is a proposal, not a mutation
**Authorization/Workflow**: Admin-only studio mutations; existing offer roles/lifecycle unchanged
**Traceability**: template hashes, draft revisions, runtime snapshots, proposals, decisions, validation, audit
**Coverage Contract**: extend the denominator beyond the 003 baseline for every new requirement, route, operation, role, failure, and state

## Constitution Check

- [x] Contracts precede consumers and generated transport types remain canonical.
- [x] No second UI, renderer ownership change, or direct browser integration is added.
- [x] Published definitions and template/runtime/proposal evidence are immutable and reproducible.
- [x] LIVE/REPLAY are explicit and never fall back.
- [x] Admin authorization and server-side validation remain authoritative.
- [x] Existing governed review/gate/approval/export lifecycle cannot be bypassed.
- [x] New acceptance obligations receive stable automated evidence.
- [x] Runtime commands remain shell-neutral; Windows/WSL execution remains a recorded integration gate.

## Architecture

```mermaid
flowchart LR
  Admin[Admin Stream Studio]
  API[StreamAdministrationController]
  Studio[StreamStudioService]
  Analyze[OfficeTemplateAnalyzer]
  Design[StreamConfigurationAssistant]
  Runtime[AiRuntimeCatalog]
  Ledger[(PostgreSQL ledger)]
  Objects[(Object storage)]
  Offer[OfferWorkflowService consumer]

  Admin --> API --> Studio
  Studio --> Analyze
  Studio --> Design --> Runtime
  Analyze --> Objects
  Studio --> Ledger
  Offer -->|published compiled definition| Ledger
```

`OfferWorkflowService` continues consuming published definitions. New configuration behavior lives in
focused services rather than expanding the transactional facade. The draft payload remains the compiled
document and gains a monotonic `draft_revision`. V6 adds immutable template, proposal, decision, and
template-reference rows plus database guards.

## Project Structure

```text
specs/004-ai-stream-studio/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/stream-studio-api.yaml
├── requirements-traceability.md
├── test-matrix.md
├── verification.md
└── tasks.md

apps/api-spring/src/main/
├── java/.../v1/api/StreamAdministrationController.java
├── java/.../v1/application/StreamStudioService.java
├── java/.../v1/application/StreamConfigurationAssistant.java
├── java/.../v1/application/StreamDefinitionValidator.java
├── java/.../v1/application/StreamStudioWorker.java
├── java/.../v1/application/AiRuntimeCatalog.java
├── java/.../v1/integration/OfficeTemplateAnalyzer.java
└── resources/db/migration/V6__stream_configuration_studio.sql

apps/frontend-vibe/src/app/
├── pages/admin-streams.page.ts
├── pages/admin-stream-version.page.ts
├── pages/offer-overview.page.ts
├── shared/offer-navigation.component.ts
├── shared/structured-content.component.ts
├── shared/help-dialog.component.ts
├── core/help.registry.ts
└── core/pending-changes.guard.ts
```

## Delivery Slices

1. Contract and V6 ledger foundation.
2. Duplication, optimistic draft updates, runtime catalog.
3. Template upload/analysis and canonical-field mappings.
4. LIVE/REPLAY design proposals and explicit decisions.
5. Guided studio and web preview.
6. Offer dashboard/navigation and structured web renderer.
7. Contextual help for every active route and step, implemented last.
8. Expanded evidence, GitNexus, documentation, and release verification.

## Complexity Tracking

No constitution violation is introduced. The Stream Studio remains an internal bounded capability in the
existing Spring deployment because it shares ledger, object-store, authorization, and audit transactions.
A separate service would add distributed consistency without an independent scaling or deployment need.
