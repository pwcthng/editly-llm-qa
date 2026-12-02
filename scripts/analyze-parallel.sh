#!/usr/bin/env bash
# Usage: scripts/analyze-parallel.sh <run-id> [workers]
# Splits the run's exec dirs into <workers> groups with similar failure counts and runs one
# `analyze` per group in parallel (one Ollama slot each; match OLLAMA_NUM_PARALLEL).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
RUN="${1:?usage: analyze-parallel.sh <run-id> [workers]}"
WORKERS="${2:-3}"

GROUPS_TEXT="$(node -e '
  const fs = require("fs"), path = require("path");
  const [dir, n] = [process.argv[1], Number(process.argv[2])];
  const execs = fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, "summary.json")))
    .map((d) => ({ d, f: JSON.parse(fs.readFileSync(path.join(dir, d, "summary.json"))).tests
      .filter((t) => t.status === "failed" || t.status === "error").length }))
    .filter((e) => e.f > 0).sort((a, b) => b.f - a.f);
  const groups = Array.from({ length: n }, () => ({ load: 0, names: [] }));
  for (const e of execs) { const g = groups.reduce((a, b) => (b.load < a.load ? b : a)); g.load += e.f; g.names.push(e.d); }
  for (const g of groups) if (g.names.length) console.log(g.names.join(" "));
' "runs/$RUN/exec" "$WORKERS")"

i=0
while read -r line; do
  [[ -n "$line" ]] || continue
  i=$((i + 1))
  read -ra execs <<< "$line"
  (
    sleep $(( (i - 1) * 5 ))
    rc=0
    docker compose run --rm -T qc analyze --run "$RUN" --exec "${execs[@]}" < /dev/null \
      > "runs/$RUN/pipeline-analyze-$i.log" 2>&1 || rc=$?
    echo "exit=$rc" >> "runs/$RUN/pipeline-analyze-$i.log"
  ) &
done <<< "$GROUPS_TEXT"
wait
echo "analyses: $(find "runs/$RUN/exec" -path '*/analysis/*.json' | wc -l | tr -d ' ')"
