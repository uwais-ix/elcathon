# GitNexus Workflow

GitNexus is installed globally and configured for Codex, Claude, and opencode.

Detailed GitNexus policy: https://github.com/uwais-ix/elcathon/blob/main/docs/gitnexus.md

After scaffold exists, index the repo:

```bash
gitnexus analyze --name elcathon --index-only /home/uwaisix/elcathon
```

## Normal Checks

```bash
gitnexus status
gitnexus detect-changes --repo elcathon --scope all
```

Use MCP tools when available:

- `list_repos`
- `route_map`
- `api_impact`
- `shape_check`
- `detect_changes`

## API Change Rule

Before changing API handlers or contracts:

1. Refresh GitNexus if stale.
2. Check route impact where applicable.
3. Check frontend consumers.
4. Run contract tests.

If GitNexus disagrees with local source, re-index and verify against local source.
