#!/usr/bin/env bash
# phases/phase-3-backend.sh — Scaffold Spring Boot backend
# Write scope: apps/api-spring/

set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

echo "[phase-3] Scaffolding Spring Boot backend..."
echo "[phase-3] This is an AI-driven phase."
echo "[phase-3] Required outputs:"
echo "  apps/api-spring/pom.xml            — Maven project (Spring Boot 3.x, Java 21)"
echo "  apps/api-spring/mvnw               — Maven wrapper"
echo "  apps/api-spring/src/main/java/...  — Application code"
echo "  apps/api-spring/src/main/resources/ — Config, Flyway migrations"
echo "  apps/api-spring/src/test/          — Tests"
echo ""
echo "[phase-3] Package structure:"
echo "  com.elcathon.offerengine"
echo "  ├── config/           — OpenAPI, CORS, S3, FastAPI client"
echo "  ├── domain/           — Domain/Stream entities, repos"
echo "  ├── run/              — Stream run, artifacts, gates"
echo "  ├── skill/            — AI/fixture skill interfaces"
echo "  ├── export/           — Export orchestration"
echo "  └── common/           — Shared DTOs, exceptions"
echo ""
echo "[phase-3] Worktree: .worktrees/backend-core/ (branch: lane/backend-core)"
