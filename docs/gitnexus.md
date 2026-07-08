# GitNexus

## Status

GitNexus is installed globally and configured for Codex, OpenCode, and Claude.

Current index:

```text
name: elcathon
path: /home/uwaisix/elcathon
```

Use `gitnexus status` to verify the indexed commit matches the current commit.

Refresh after the component scaffold exists or after large merges:

```bash
gitnexus analyze --name elcathon --index-only /home/uwaisix/elcathon
```

## Ignore Policy

`.gitnexusignore` excludes:

- ignored local Office/PDF corpus
- `.env` files
- local service state
- dependencies
- build outputs
- local worktrees
- IDE files

## Normal Commands

```bash
gitnexus status
gitnexus analyze --name elcathon --index-only /home/uwaisix/elcathon
gitnexus detect-changes --repo elcathon --scope all
```

Use MCP tools when available:

- `list_repos`
- `route_map`
- `api_impact`
- `shape_check`
- `detect_changes`

## API Change Rule

Before changing Spring API handlers or generated client contracts:

1. Refresh index if stale.
2. Run route/impact checks where applicable.
3. Check frontend consumers.
4. Run contract tests.

If GitNexus data conflicts with local source, local source wins after re-indexing.

## Monorepo Rule

Use one GitNexus repo index named `elcathon`. Do not create GitNexus groups unless the project later splits into multiple Git repositories.
