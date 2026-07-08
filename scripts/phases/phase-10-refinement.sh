#!/usr/bin/env bash
# phases/phase-10-refinement.sh — Iterative refinement loop
# This is the self-improvement phase — runs after initial scaffold

set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

echo "[phase-10] Refinement loop active..."
echo "[phase-10] This is an AI-driven phase."
echo "[phase-10] AI agent should:"
echo "  1. Review all existing code for quality gaps"
echo "  2. Run all tests, fix failures"
echo "  3. Add missing edge cases and error handling"
echo "  4. Improve UI/UX polish"
echo "  5. Add real RAG (replace fixtures with Spring AI)"
echo "  6. Add real document parsing"
echo "  7. Add real XLSX formula import"
echo "  8. Run \$speckit-checklist after each round"
echo "  9. Repeat until all quality bars are met"
echo ""
echo "[phase-10] After each iteration:"
echo "  scripts/engine.sh will re-run SpecKit to find new tasks"
echo "  This loop runs indefinitely until stopped"
