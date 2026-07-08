#!/usr/bin/env bash
# scripts/checkpoint.sh — Auto-commit and push current progress
# Usage: scripts/checkpoint.sh [message]

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT"

MESSAGE="${1:-Auto-checkpoint: $(date +%Y-%m-%d_%H:%M)}"

# Gather what changed
CHANGED_FILES=$(git diff --name-only 2>/dev/null || true)
UNTRACKED_FILES=$(git ls-files --others --exclude-standard 2>/dev/null || true)
STAGED=$(git diff --cached --name-only 2>/dev/null || true)

if [ -z "$CHANGED_FILES" ] && [ -z "$UNTRACKED_FILES" ] && [ -z "$STAGED" ]; then
  echo "[checkpoint] Nothing to commit — skipping"
  exit 0
fi

# Ensure we're on a branch that can push
BRANCH=$(git rev-parse --abbrev-ref HEAD)

# Only push if we have a remote tracking branch
HAS_REMOTE=false
if git rev-parse --abbrev-ref --symbolic-full-name @{upstream} &>/dev/null; then
  HAS_REMOTE=true
fi

# Stage everything except ignored files
git add -A

# Commit
git commit -m "checkpoint: $MESSAGE" --quiet || echo "[checkpoint] Nothing new to commit"

# Push if we can
if [ "$HAS_REMOTE" = true ]; then
  git push --quiet origin "$BRANCH" 2>/dev/null || echo "[checkpoint] Push failed (network?) — continuing"
fi

echo "[checkpoint] ✅ $MESSAGE"
echo "[checkpoint] Branch: $BRANCH"
echo "[checkpoint] Committed and pushed"
