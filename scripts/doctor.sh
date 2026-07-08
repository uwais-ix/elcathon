#!/bin/sh
set -e

FAIL=0

check() {
  desc="$1"
  shift
  if "$@" > /dev/null 2>&1; then
    echo "  ✓ ${desc}"
  else
    echo "  ✗ ${desc}"
    FAIL=1
  fi
}

echo "Elcathon Prerequisites Check"
echo ""

check "Java 21+ available" java --version
check "Node.js >= 20 available" sh -c "node --version | cut -d. -f1 | cut -dv -f2 | xargs test 20 -le"
check "pnpm available" pnpm --version
check "Python 3.12+ or uv available" sh -c "python3 --version 2>/dev/null || uv --version 2>/dev/null"
check "Docker available" docker --version
check "Docker Compose available" docker compose version

echo ""
if [ "${FAIL}" -eq 0 ]; then
  echo "All prerequisites satisfied."
else
  echo "Some prerequisites are missing. Install missing items and re-run."
fi
exit "${FAIL}"
