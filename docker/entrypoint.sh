#!/usr/bin/env bash
set -euo pipefail
cd /app

if [[ ! -f editly/package.json ]]; then
  echo "editly submodule missing; run: git submodule update --init" >&2
  exit 1
fi

if [[ ! -f editly/dist/cli.js ]]; then
  echo "building editly..." >&2
  (cd editly && npm run build >&2)
fi

[[ -s fixtures/videos/red_2s.mp4 ]] || bash scripts/gen-fixtures.sh >&2

case "${1:-}" in
  gen-cases | review | build-specs | gen-scripts | test | analyze | metrics | report | smoke)
    set -- pnpm exec tsx src/cli.ts "$@"
    ;;
esac

exec xvfb-run -a --server-args="-screen 0 1280x1024x24 -ac" "$@"
