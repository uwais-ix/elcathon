# ADR-0012: Interactive Graph Visualization

Date: 2026-07-08
Status: Superseded by ADR-0015

## Context

Streams, runs, and feedback have complex relationships that are hard to understand from tabular data. An interactive graph visualization helps admins see dependencies, trace execution paths, and analyze feedback networks.

## Decision

- Build as a **shared Angular component** in `frontend-vibe` only
- Support **4 layout algorithms**: force-directed (default), dagre (hierarchical), circular, radial
- Support **3 view types**:
  1. **Stream Dependencies** — which streams depend on which
  2. **Run Traceability** — trace artifacts and gates through a run
  3. **Feedback Network** — feedback relationships between users and artifacts
- Use **D3-force** for force-directed layout, dagre for hierarchical layout
- Render with SVG for node/edge interaction (hover, click, drag)
- Include: context menu (right-click), controls panel (zoom, layout switch, filter), info panel (selected-node details)
- Backend provides graph data via existing admin API

## Consequences

- Four layouts cover all visualization needs (hierarchy, relationship, clustering, radial)
- SVG enables rich interaction (hover tooltips, click-to-select, drag-to-reposition)
- Context menu and info panel provide deep inspection
- Graph component is reusable across all 3 views
- Force layout auto-arranges nodes; layout switch lets users choose best view

## Related

- `apps/frontend-vibe/src/app/shared/graph-viz/` — all components
- `apps/frontend-vibe/src/app/admin/pages/graph/` — page wrapper
