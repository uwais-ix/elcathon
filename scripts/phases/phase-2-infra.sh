#!/usr/bin/env bash
# phases/phase-2-infra.sh — Scaffold infrastructure runtime
# Builds: Docker Compose stack, Taskfile.yml, init scripts
# Write scope: infra/, scripts/, Taskfile.yml, .env.example

set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

echo "[phase-2] Scaffolding infrastructure..."
echo "[phase-2] This is an AI-driven phase."
echo "[phase-2] Required outputs:"
echo "  infra/compose/docker-compose.yml  — PostgreSQL+pgvector:55432, MinIO:9000/9001, optional Ollama/Neo4j"
echo "  infra/compose/init-db.sql          — Database initialization"
echo "  infra/compose/init-storage.sh      — MinIO bucket creation"
echo "  Taskfile.yml                       — All dev commands"
echo "  .env.example                       — All env vars"
echo "  scripts/doctor.sh                  — Prerequisites check"
echo "  scripts/env-init.sh                — .env setup"
echo ""
echo "[phase-2] AI agent must implement these files."
echo "[phase-2] Worktree: .worktrees/infra-runtime/ (branch: lane/infra-runtime)"
