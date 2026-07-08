#!/usr/bin/env bash
# phases/phase-0-speckit.sh — Run SpecKit pipeline to lock scope
# Called by engine.sh when T001-T006 are next

set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT"

echo "[phase-0] Running SpecKit pipeline..."
echo "[phase-0] Constitution exists at .specify/memory/constitution.md"
echo "[phase-0] Templates available:"
ls .specify/templates/

# NOTE: The actual Speckit commands (constitution, specify, plan, tasks)
# are AI-driven and executed by the AI agent via skills.
# This script documents the expected flow and validates state.

echo ""
echo "[phase-0] Expected flow:"
echo "  1. \$speckit-constitution  — review/amend principles"
echo "  2. \$speckit-specify       — define first feature vertical slice"
echo "  3. \$speckit-clarify       — resolve ambiguities"
echo "  4. \$speckit-plan          — technical design"
echo "  5. \$speckit-tasks         — generate task list"
echo "  6. \$speckit-analyze       — consistency check"
echo ""
echo "[phase-0] Current constitution version:"
grep "^\\*\\*Version" .specify/memory/constitution.md || echo "  (not found)"
echo ""
echo "[phase-0] Phase 0 is AI-driven — AI agent must execute Speckit commands."
echo "[phase-0] After Speckit completes, run: scripts/engine.sh resume"
