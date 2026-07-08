#!/usr/bin/env bash
# phases/phase-4-docgen.sh — Scaffold FastAPI document producer
# Write scope: apps/docgen-fastapi/

set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

echo "[phase-4] Scaffolding FastAPI docgen..."
echo "[phase-4] This is an AI-driven phase."
echo "[phase-4] Required outputs:"
echo "  apps/docgen-fastapi/pyproject.toml  — Python project (FastAPI)"
echo "  apps/docgen-fastapi/app/main.py     — FastAPI app with /health, /produce"
echo "  apps/docgen-fastapi/app/models.py   — Pydantic models"
echo "  apps/docgen-fastapi/app/renderers/  — XLSX, DOCX, PDF renderers"
echo "  apps/docgen-fastapi/tests/          — Tests"
echo ""
echo "[phase-4] Contract:"
echo "  POST /produce  accepts resolved render payload"
echo "  Returns { bytes, manifest, checksum, suggested_object_key }"
echo ""
echo "[phase-4] Worktree: .worktrees/docgen-fastapi/ (branch: lane/docgen-fastapi)"
