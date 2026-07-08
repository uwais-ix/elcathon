#!/usr/bin/env bash
# phases/phase-7-packages.sh — Create shared packages
# Write scope: packages/shared-fixtures/, packages/theme-catppuccin/

set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

echo "[phase-7] Creating shared packages..."
echo "[phase-7] This is an AI-driven phase."
echo "[phase-7] Required outputs:"
echo ""
echo "  packages/shared-fixtures/:"
echo "    fixtures/domains.json         — Seeded domains"
echo "    fixtures/streams.json         — Seeded streams"
echo "    fixtures/run.json             — Sample stream run"
echo "    fixtures/artifacts.json       — Artifact rows"
echo "    fixtures/gates.json           — Gate results"
echo "    fixtures/calculations.json    — Calculation graph"
echo "    fixtures/export.json          — Export manifest"
echo "    package.json                  — Workspace package"
echo ""
echo "  packages/theme-catppuccin/:"
echo "    preset.ts                     — PrimeNG Aura token preset"
echo "    package.json                  — Workspace package"
