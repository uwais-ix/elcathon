# Elcathon Wiki

This wiki is generated from markdown stored in the repository under `docs/wiki`.

Agents should update these source files first, commit them, and then publish to the GitHub Wiki with:

```bash
python scripts/sync_wiki.py
```

If GitHub Wiki is unavailable because the repository is private on GitHub Free, or if the wiki Git repository is not initialized, these files remain the canonical wiki source and the sync workflow skips publishing.

## Start Here

- [Architecture](Architecture)
- [Component Map](Component-Map)
- [Local Runtime](Local-Runtime)
- [Implementation Lanes](Implementation-Lanes)
- [Decisions](Decisions)
- [SpecKit Workflow](SpecKit-Workflow)
- [GitNexus Workflow](GitNexus-Workflow)
- [CI/CD](CI-CD)
- [Source Corpus](Source-Corpus)
- [Agent Update Rules](Agent-Update-Rules)

## Current Phase

Foundation setup:

- private GitHub monorepo
- SpecKit initialized with Codex, Claude, and opencode integrations
- direct Angular to Spring Boot
- PostgreSQL/pgvector authoritative
- provider-neutral object storage architecture (S3-compatible contract)
- Python renderer only
- hybrid local runtime
- GitNexus index after scaffold

## First Bootstrap Plan

Use the first bootstrap plan to execute the component skeleton with subagents and disjoint write scopes:

https://github.com/uwais-ix/elcathon/blob/main/docs/superpowers/plans/2026-07-08-elcathon-component-bootstrap.md
