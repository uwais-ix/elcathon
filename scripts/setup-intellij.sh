#!/usr/bin/env bash
# scripts/setup-intellij.sh — Install IntelliJ run configurations
# Copies .run/*.xml into .idea/runConfigurations/ so IntelliJ picks them up.

set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

IDEA_DIR="$REPO_ROOT/.idea"
RUN_DIR="$REPO_ROOT/.run"
IDEA_RUN_DIR="$IDEA_DIR/runConfigurations"

mkdir -p "$IDEA_RUN_DIR"

if [ ! -d "$RUN_DIR" ]; then
  echo "[setup-intellij] No .run/ directory found. Nothing to do."
  exit 0
fi

count=0
for f in "$RUN_DIR"/*.xml; do
  if [ -f "$f" ]; then
    cp "$f" "$IDEA_RUN_DIR/"
    count=$((count + 1))
  fi
done

echo "[setup-intellij] ✅ $count run configurations installed to $IDEA_RUN_DIR"
echo "[setup-intellij] Restart IntelliJ or reload project to see them in the toolbar."
