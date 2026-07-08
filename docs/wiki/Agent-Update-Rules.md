# Agent Update Rules

## Documentation

Canonical docs live in the repo. GitHub Wiki is a published view.

Use one owner per fact:

- ports and profiles: `docs/runtime-topology.md`
- run commands: `docs/local-development.md`
- CI paths and jobs: `docs/ci-cd.md`
- GitNexus policy: `docs/gitnexus.md`
- lane scopes: `docs/subagent-worktree-plan.md`
- architecture decisions: `docs/adr/*.md`
- source corpus policy: `docs/source-corpus.md`

When updating documentation:

1. Edit `docs/**` and `docs/wiki/**`.
2. Keep wiki pages concise and navigable.
3. Commit the repo markdown.
4. Run `python scripts/sync_wiki.py` for immediate wiki update, or rely on the workflow after merge to `main`.

Do not make browser-only wiki edits unless they are copied back into `docs/wiki/**`.

If GitHub Wiki is unavailable for the current private repo plan, `docs/wiki/**` remains canonical and the workflow skips publishing.

## Implementation

Use worktrees for lanes. Keep write scopes disjoint. Do not revert other agents' changes.

## Source Corpus

Do not commit `light/` or `strategic|normal/`. Curate sanitized, Windows-safe fixtures.

## GitNexus

Refresh the GitNexus index after scaffold and after large merges.

## SpecKit

Scope changes land in `specs/**` through the SpecKit flow. If a scope change affects the baseline architecture, update the matching ADR and wiki page in the same commit.
