#!/usr/bin/env bash
# phases/phase-1-git.sh — Create worktree branches for all lanes
# Called by engine.sh for T010-T014

set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT"

WORKTREE_BASE="$REPO_ROOT/.worktrees"
MAIN_BRANCH="main"

LANES=(
  "infra-runtime:phase-2-infra"
  "backend-core:phase-3-backend"
  "docgen-fastapi:phase-4-docgen"
  "frontend-vibe:phase-5-vibe"
  "frontend-crafted:phase-6-crafted"
)

create_lane() {
  local lane_name="$1"
  local branch="lane/$lane_name"
  local wt_path="$WORKTREE_BASE/$lane_name"

  if git rev-parse --verify "$branch" &>/dev/null; then
    echo "[git] Branch $branch already exists"
  else
    echo "[git] Creating branch $branch from $MAIN_BRANCH..."
    git branch "$branch" "$MAIN_BRANCH"
  fi

  if [ -d "$wt_path" ]; then
    echo "[git] Worktree $wt_path already exists"
  else
    echo "[git] Creating worktree at $wt_path..."
    git worktree add "$wt_path" "$branch" 2>&1 || echo "  (worktree may already exist)"
  fi

  echo "[git] Lane $lane_name ready at $wt_path"
}

echo "[phase-1] Creating all lane branches and worktrees..."
mkdir -p "$WORKTREE_BASE"

for lane_entry in "${LANES[@]}"; do
  IFS=':' read -r lane_name phase <<< "$lane_entry"
  echo ""
  echo "━━━ $lane_name ($phase) ━━━"
  create_lane "$lane_name"
done

echo ""
echo "[phase-1] All lanes ready:"
git branch --list 'lane/*'
echo ""
echo "[phase-1] Worktrees:"
git worktree list
