# CI/CD

## CI First

Initial CI jobs:

- docs
- infra
- backend
- python
- frontend matrix
- integration smoke after skeleton exists (including object-storage manifest/checksum checks)

## Workflow Files

```text
.github/workflows/ci.yml
.github/workflows/wiki-sync.yml
```

Detailed CI plan: https://github.com/uwais-ix/elcathon/blob/main/docs/ci-cd.md

## Wiki Sync

`docs/wiki/**` is the source of truth. On push to `main`, GitHub Actions publishes those files to the GitHub Wiki when the wiki Git repository is reachable.

For private repositories on GitHub Free, GitHub Wiki is unavailable. The workflow checks repository wiki availability and skips publishing when `has_wiki` is false or the wiki Git repository returns `Repository not found`.

Object-storage policy:

- Keep MinIO only as local/CI object-store implementation.
- Validate that docs and runtime docs describe provider-neutral object-storage config (`OBJECT_STORAGE_*`).

Manual sync:

```bash
python scripts/sync_wiki.py
```

## CD Later

Add CD after local vertical slice is stable. Use OIDC for cloud credentials where possible.
