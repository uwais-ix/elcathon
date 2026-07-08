# SpecKit Workflow

SpecKit is installed at the repo root with Codex as default integration.

Installed integrations:

- Codex
- Claude Code
- opencode

## Flow

```text
$speckit-constitution
$speckit-specify
$speckit-clarify   # optional
$speckit-plan
$speckit-tasks
$speckit-analyze   # optional
$speckit-implement
```

## Use In This Project

First set up all component skeletons and contracts. Then use SpecKit to refine depth:

- fixture AI vs real Spring AI
- fixture ingestion vs real parsing
- fixed calculation graph vs imported workbook formulas
- one frontend vs both in demo
- Neo4j now vs later

SpecKit output belongs in `specs/**` and `.specify/**`.
