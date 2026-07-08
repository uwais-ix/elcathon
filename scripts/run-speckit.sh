#!/usr/bin/env bash
# scripts/run-speckit.sh — SpecKit pipeline wrapper
# Usage: scripts/run-speckit.sh [phase]
#   phase: constitution | specify | clarify | plan | tasks | analyze | refresh

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT"

PHASE="${1:-refresh}"
LOG_DIR="$SCRIPT_DIR/logs"
TIMESTAMP=$(date +%Y%m%d-%H%M%S)

case "$PHASE" in
  constitution)
    echo "[speckit] Running constitution..."
    # The AI agent runs this via the speckit-constitution skill
    echo "[speckit] To run: invoke \$speckit-constitution in your AI tool"
    echo "[speckit] Output: .specify/memory/constitution.md"
    ;;

  specify)
    echo "[speckit] Running specification..."
    echo "[speckit] To run: invoke \$speckit-specify in your AI tool"
    echo "[speckit] Output: specs/<NNN>-<feature>/spec.md"
    ;;

  clarify)
    echo "[speckit] Running clarification..."
    echo "[speckit] To run: invoke \$speckit-clarify in your AI tool"
    ;;

  plan)
    echo "[speckit] Running planning..."
    echo "[speckit] To run: invoke \$speckit-plan in your AI tool"
    echo "[speckit] Output: specs/<NNN>-<feature>/plan.md"
    ;;

  tasks)
    echo "[speckit] Generating tasks..."
    echo "[speckit] To run: invoke \$speckit-tasks in your AI tool"
    echo "[speckit] Output: specs/<NNN>-<feature>/tasks.md"
    ;;

  analyze)
    echo "[speckit] Running cross-artifact analysis..."
    echo "[speckit] To run: invoke \$speckit-analyze in your AI tool"
    ;;

  refresh)
    echo "[speckit] Running full refresh pipeline..."
    echo "[speckit] analyze → tasks (to regenerate based on latest state)"
    bash "$0" analyze
    bash "$0" tasks
    ;;

  *)
    echo "Usage: $0 [constitution|specify|clarify|plan|tasks|analyze|refresh]"
    exit 1
    ;;
esac

echo "[speckit] Done: $PHASE at $TIMESTAMP"
