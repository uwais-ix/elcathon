<!-- SPECKIT START -->
For the current architecture, project structure, contracts, runtime commands, and
verification gates, read `specs/003-offer-generation/plan.md`.
<!-- SPECKIT END -->

# Elcathon Agent Rules

Before changing code, read:

- `README.md`
- `docs/architecture.md`
- `docs/subagent-worktree-plan.md`
- `/home/uwaisix/workspace/projects/elcathon/context.md`
- `/home/uwaisix/workspace/projects/elcathon/workflow.md`
- `/home/uwaisix/workspace/projects/elcathon/conventions.md`
- `/home/uwaisix/workspace/projects/elcathon/decisions.md`

The local Office/PDF source corpus under `light/` and `strategic|normal/` is ignored and must not be committed directly. Curate Windows-safe sample fixtures before adding anything derived from it.

Use SpecKit to refine scope:

- `$speckit-constitution` for project principles
- `$speckit-specify` for feature intent
- `$speckit-plan` for technical plan
- `$speckit-tasks` for implementation tasks

Use GitNexus after scaffold exists:

- `gitnexus analyze --name elcathon --index-only /home/uwaisix/elcathon`
- `gitnexus status`
- `gitnexus detect-changes --scope all`

For implementation work, create isolated worktrees per lane and keep write scopes disjoint.

Wiki source lives in `docs/wiki/**`. Do not edit GitHub Wiki pages only through the browser because that creates drift. Update `docs/wiki/**`, commit the markdown, then run `python scripts/sync_wiki.py` or rely on the wiki sync workflow after merge to `main`.
