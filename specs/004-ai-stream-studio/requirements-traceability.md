# Requirements Traceability: AI Stream Studio

**Feature**: `004-ai-stream-studio`
**Status**: Verified by the integrated 101-test Playwright run and 418/418 executed-owner validator.

## Functional Requirements

| Requirement | Observable proof | Evidence ID | Verified owner | Status |
|-------------|------------------|-------------|---------------|--------|
| FR-001 | Blank stream opens guided controls with no JSON or UUID entry | `PW-SS-FR-001` | `stream-studio.spec.ts` | COVERED |
| FR-002 | Duplicate creates independent version-one draft with lineage | `PW-SS-FR-002` | `stream-studio.spec.ts` | COVERED |
| FR-003 | Stale draft revision returns conflict and preserves newer data | `PW-SS-FR-003` | `stream-studio.spec.ts` | COVERED |
| FR-004 | Every studio step is URL-backed and directly navigable | `PW-SS-FR-004` | `stream-studio.spec.ts` | COVERED |
| FR-005 | Typed fields/content/calculation/mapping/check/runtime controls persist | `PW-SS-FR-005` | `stream-studio.spec.ts` | COVERED |
| FR-006 | DOCX/XLSX upload travels through Spring only | `PW-SS-FR-006` | `stream-studio.spec.ts` | COVERED |
| FR-007 | Template detail exposes immutable content and analysis evidence | `PW-SS-FR-007` | `stream-studio.spec.ts` | COVERED |
| FR-008 | DOCX/XLSX structure/formulas are preserved without executable macros | `PW-SS-FR-008` | `stream-studio.spec.ts` | COVERED |
| FR-009 | Cross-template field mappings and type conflicts are readable | `PW-SS-FR-009` | `stream-studio.spec.ts` | COVERED |
| FR-010 | Calculation builder accepts only registered operations and acyclic inputs | `PW-SS-FR-010` | `stream-studio.spec.ts` | COVERED |
| FR-011 | Design mode is explicit and never silently changes | `PW-SS-FR-011` | `stream-studio.spec.ts` | COVERED |
| FR-012 | Proposal attempt is durably visible before/through execution | `PW-SS-FR-012` | `stream-studio.spec.ts` | COVERED |
| FR-013 | AI success creates a proposal while the draft stays unchanged | `PW-SS-FR-013` | `stream-studio.spec.ts` | COVERED |
| FR-014 | Selective apply records immutable decision and before/after hashes | `PW-SS-FR-014` | `stream-studio.spec.ts` | COVERED |
| FR-015 | Failed/dismissed/stale proposals perform zero draft mutation | `PW-SS-FR-015` | `stream-studio.spec.ts` | COVERED |
| FR-016 | Runtime catalog displays the sanitized active Spring default | `PW-SS-FR-016` | `stream-studio.spec.ts` | COVERED |
| FR-017 | Runtime UI/API cannot submit or reveal endpoints/secrets | `PW-SS-FR-017` | `stream-studio.spec.ts` | COVERED |
| FR-018 | Publication resolves dynamic default into concrete versioned snapshot | `PW-SS-FR-018` | `stream-studio.spec.ts` | COVERED |
| FR-019 | Definition hash pins templates/runtime/web/calculation/check evidence | `PW-SS-FR-019` | `stream-studio.spec.ts` | COVERED |
| FR-020 | Web preview/revision uses typed renderers and no raw JSON | `PW-SS-FR-020` | `stream-studio.spec.ts` | COVERED |
| FR-021 | Dashboard exposes progress/evidence and truthful legal next action | `PW-SS-FR-021` | `stream-studio.spec.ts` | COVERED |
| FR-022 | Shared offer navigation is role-aware and preserves offer context | `PW-SS-FR-022` | `stream-studio.spec.ts` | COVERED |
| FR-023 | Offer list always opens stable overview route | `PW-SS-FR-023` | `stream-studio.spec.ts` | COVERED |
| FR-024 | Existing schema-one stream remains executable/readable | `PW-SS-FR-024` | `stream-studio.spec.ts` | COVERED |
| FR-025 | Review groups blockers by studio step and publication rejects them | `PW-SS-FR-025` | `stream-studio.spec.ts` | COVERED |
| FR-026 | Configuration activity remains correlated and auditable | `PW-SS-FR-026` | `stream-studio.spec.ts` | COVERED |
| FR-027 | Every active route and studio step exposes correct help | `PW-SS-FR-027` | `contextual-help.spec.ts` | COVERED |
| FR-028 | Help is keyboard/mobile operable and restores focus/page state | `PW-SS-FR-028` | `contextual-help.spec.ts` | COVERED |
| FR-029 | Browser transport comes only from generated client operations | `PW-SS-FR-029` | `coverage-manifest.spec.ts` | COVERED |
| FR-030 | Expanded evidence denominator has one passing owner per obligation | `PW-SS-FR-030` | `coverage-manifest.spec.ts` | COVERED |

## Acceptance Scenarios

| Scenario | Journey proof | Evidence ID | Verified owner | Status |
|----------|---------------|-------------|---------------|--------|
| US1-AS1 | Duplicate published stream and edit independently | `PW-SS-US1-AS1` | `stream-studio.spec.ts` | COVERED |
| US1-AS2 | Start a friendly blank draft | `PW-SS-US1-AS2` | `stream-studio.spec.ts` | COVERED |
| US1-AS3 | Reject stale concurrent save | `PW-SS-US1-AS3` | `stream-studio.spec.ts` | COVERED |
| US1-AS4 | Configure full definition without JSON | `PW-SS-US1-AS4` | `stream-studio.spec.ts` | COVERED |
| US2-AS1 | Store and inspect immutable template evidence | `PW-SS-US2-AS1` | `stream-studio.spec.ts` | COVERED |
| US2-AS2 | Preview DOCX structure and placeholders | `PW-SS-US2-AS2` | `stream-studio.spec.ts` | COVERED |
| US2-AS3 | Preview XLSX sheets/cells/formulas safely | `PW-SS-US2-AS3` | `stream-studio.spec.ts` | COVERED |
| US2-AS4 | Map multiple templates through one field | `PW-SS-US2-AS4` | `stream-studio.spec.ts` | COVERED |
| US2-AS5 | Reject unsafe/unsupported template truthfully | `PW-SS-US2-AS5` | `stream-studio.spec.ts` | COVERED |
| US3-AS1 | Show sanitized application default | `PW-SS-US3-AS1` | `stream-studio.spec.ts` | COVERED |
| US3-AS2 | Persist explicit LIVE/REPLAY attempt first | `PW-SS-US3-AS2` | `stream-studio.spec.ts` | COVERED |
| US3-AS3 | Review grouped proposal without mutation | `PW-SS-US3-AS3` | `stream-studio.spec.ts` | COVERED |
| US3-AS4 | Selectively apply against expected revision | `PW-SS-US3-AS4` | `stream-studio.spec.ts` | COVERED |
| US3-AS5 | Provider/validation failure never falls back | `PW-SS-US3-AS5` | `stream-studio.spec.ts` | COVERED |
| US3-AS6 | Stale proposal cannot overwrite newer work | `PW-SS-US3-AS6` | `stream-studio.spec.ts` | COVERED |
| US4-AS1 | Dashboard summarizes all lifecycle evidence | `PW-SS-US4-AS1` | `stream-studio.spec.ts` | COVERED |
| US4-AS2 | Render all safe typed web components | `PW-SS-US4-AS2` | `stream-studio.spec.ts` | COVERED |
| US4-AS3 | Navigate focused offer views by role | `PW-SS-US4-AS3` | `stream-studio.spec.ts` | COVERED |
| US4-AS4 | Open stable dashboard from offer list | `PW-SS-US4-AS4` | `stream-studio.spec.ts` | COVERED |
| US5-AS1 | Review every grouped blocker | `PW-SS-US5-AS1` | `stream-studio.spec.ts` | COVERED |
| US5-AS2 | Pin resolved profile runtime on publish | `PW-SS-US5-AS2` | `stream-studio.spec.ts` | COVERED |
| US5-AS3 | Preserve publication after defaults/assets change | `PW-SS-US5-AS3` | `stream-studio.spec.ts` | COVERED |
| US5-AS4 | Audit every configuration mutation/decision | `PW-SS-US5-AS4` | `stream-studio.spec.ts` | COVERED |
| US6-AS1 | Open route/role/step-aware help everywhere | `PW-SS-US6-AS1` | `contextual-help.spec.ts` | COVERED |
| US6-AS2 | Close help and preserve focus/page state | `PW-SS-US6-AS2` | `contextual-help.spec.ts` | COVERED |
| US6-AS3 | Static completeness rejects missing topic | `PW-SS-US6-AS3` | `coverage-manifest.spec.ts` | COVERED |

## Success Criteria

| Criterion | Measurable proof | Evidence ID | Verified owner | Status |
|-----------|------------------|-------------|---------------|--------|
| SC-001 | Duplicate reaches its editable Studio in less than 60 seconds | `PW-SS-SC-001` | `stream-studio.spec.ts` | COVERED |
| SC-002 | A full guided stream is configured and published without JSON or UUID input | `PW-SS-SC-002` | `admin-stream-roles.spec.ts` | COVERED |
| SC-003 | Office fixtures expose every expected heading, placeholder, sheet, formula, and locator | `PW-SS-SC-003` | `stream-studio.spec.ts` | COVERED |
| SC-004 | One hundred failed or stale proposals leave draft revision and content hash unchanged | `PW-SS-SC-004` | `stream-studio-api.spec.ts` | COVERED |
| SC-005 | Published definition, runtime, and template hashes survive an active-default change | `PW-SS-SC-005` | `stream-studio.spec.ts` | COVERED |
| SC-006 | All seven typed content components render without overflow on desktop and mobile | `PW-SS-SC-006` | `stream-studio.spec.ts` | COVERED |
| SC-007 | Every offer state and role receives the exact legal dashboard action and views | `PW-SS-SC-007` | `public-api.spec.ts` | COVERED |
| SC-008 | Every active route and Studio step exposes accessible contextual help | `PW-SS-SC-008` | `contextual-help.spec.ts` | COVERED |
| SC-009 | Static and executed-result validators report exactly 418 of 418 evidence IDs | `PW-SS-SC-009` | `coverage-manifest.spec.ts` | COVERED |
| SC-010 | Governed journeys have no serious accessibility issue or unexpected browser/request error | `PW-SS-SC-010` | `accessibility-core.spec.ts` | COVERED |
