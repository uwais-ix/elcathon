# SpecKit Workflow

SpecKit is installed at the repo root for agent-assisted scope refinement.

## Integration

| Agent | Command |
|-------|---------|
| Codex (default) | `$speckit-constitution`, `$speckit-specify`, `$speckit-plan`, `$speckit-tasks`, `$speckit-analyze`, `$speckit-implement` |
| OpenCode | `$speckit.constitution`, `$speckit.specify` |
| Claude Code | `$speckit-constitution` |

## Workflow

```text
$speckit-constitution    — Review/amend project principles
$speckit-specify         — Define feature intent in spec.md
$speckit-clarify         — Resolve ambiguities (optional)
$speckit-plan            — Technical design in plan.md
$speckit-tasks           — Generate tasks.md
$speckit-analyze         — Cross-artifact consistency check (optional)
$speckit-implement       — Execute implementation tasks
```

## Current Specs

| Spec | Status | Description |
|------|--------|-------------|
| `specs/001-component-bootstrap/` | Complete | Initial component skeleton scaffold |
| `specs/002-admin-training/` | Complete | Admin & training platform |

Spec output lives in `specs/**` and `.specify/**`.

## Usage

SpecKit is designed for deepening scope after the component skeleton exists. Use it to refine:

- Fixture AI vs real Spring AI
- Fixture ingestion vs real parsing
- Fixed calculation graph vs imported workbook formulas
- One frontend vs both in demo
- Neo4j now vs later
