# ADR-0011: Blueprint Visual Scripting Editor

Date: 2026-07-08
Status: Superseded by ADR-0015

## Context

Offer streams need configurable workflows beyond simple linear steps. A visual scripting editor lets admins define calculation graphs, approval chains, and skill pipelines without writing code.

## Decision

- Build a **shared Angular component** in `frontend-vibe` only
- Use **SVG canvas** for rendering nodes and connections (not Canvas/WebGL — SVG works better with Angular change detection for interactive editing)
- Support **14 node types**: Start, End, Input, Output, Calculation, Gate, Skill, Condition, Loop, Branch, Merge, DataSource, Transform, Notification
- Include: node palette (drag-drop), mini-map navigator, properties panel, zoom/pan controls
- Nodes connect via draggable ports; connections rendered as SVG paths with arrow markers
- Data model: `nodes[]`, `links[]`, `properties` per node — stored as JSON
- Backend provides blueprint CRUD via existing admin API
- **Vibe only** — Crafted uses pre-defined flows

## Consequences

- SVG enables DOM-based event handling for clicks, drags, and keyboard shortcuts
- 14 node types cover the full workflow spectrum
- Blueprint JSON is portable and versionable
- Mini-map improves navigation on large canvases
- Properties panel gives type-specific editing per node

## Related

- `apps/frontend-vibe/src/app/shared/blueprint-editor/` — all components
- `apps/frontend-vibe/src/app/admin/pages/blueprints/` — list and page wrappers
