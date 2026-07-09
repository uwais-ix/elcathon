#!/usr/bin/env bash
# Audits bundle sizes and performance metrics for Elcathon frontends

set -euo pipefail
cd "$(dirname "$0")/.."

echo "=== Bundle Size Audit ==="

for app in frontend-vibe frontend-crafted; do
  echo ""
  echo "--- $app ---"
  dir="apps/$app"
  if [ -f "$dir/angular.json" ]; then
    (cd "$dir" && npx ng build --configuration production 2>/dev/null)
    if [ -d "$dir/dist/browser" ]; then
      ls -lh "$dir/dist/browser/" | awk '{if(NR>1) print $5, $9}'
      echo ""
      echo "Largest files:"
      find "$dir/dist/browser" -maxdepth 1 -type f -name "*.js" -o -name "*.css" | xargs ls -lhS 2>/dev/null | head -10
    fi
  else
    echo "Skipped (no angular.json)"
  fi
done

echo ""
echo "=== Lighthouse Audit ==="
echo "Run: npx lhci autorun --collect.url=http://localhost:4200"
echo ""
echo "=== Manual Checks ==="
echo "- npm run build:prod in each frontend"
echo "- Check dist/ for large bundles"
echo "- Verify lazy chunk loading in browser DevTools (Network tab)"
echo "- Verify responsive breakpoints: 320px, 480px, 768px, 1024px, 1440px"
echo "- Check touch targets min 44x44px"
echo "- Verify OnPush change detection in component tree (Angular DevTools)"
