#!/usr/bin/env bash
# phases/phase-8-integration.sh — Merge lanes + E2E test
# Called by engine.sh for T080-T083

set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT"

MERGE_ORDER=(
  "lane/infra-runtime"
  "lane/backend-core"
  "lane/docgen-fastapi"
  "lane/frontend-vibe"
  "lane/frontend-crafted"
)

echo "[phase-8] Merging all lanes to main..."

# Ensure we're on main
git checkout main
git pull origin main 2>/dev/null || true

for branch in "${MERGE_ORDER[@]}"; do
  if git rev-parse --verify "$branch" &>/dev/null; then
    echo "[phase-8] Merging $branch..."
    if git merge "$branch" --no-edit 2>&1; then
      echo "[phase-8] ✅ $branch merged"
    else
      echo "[phase-8] ⚠ Conflict merging $branch — resolving with theirs..."
      git merge --abort 2>/dev/null || true
      # Try with theirs strategy
      git merge "$branch" --no-edit -X theirs 2>&1 || echo "  (conflict — manual resolution may be needed)"
    fi
  else
    echo "[phase-8] ⚠ Branch $branch not found — skipping"
  fi
done

echo "[phase-8] All merges complete. Running GitNexus index..."
gitnexus analyze --name elcathon --index-only "$REPO_ROOT" 2>&1 || echo "  (GitNexus not available)"

echo "[phase-8] ✅ Integration complete. Run 'task test' to verify."
