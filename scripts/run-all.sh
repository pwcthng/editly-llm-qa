#!/usr/bin/env bash
# Full experiment for one run id, executed through the qc Docker service.
# Usage: scripts/run-all.sh <run-id> [phase...]
#   phases: generate review specs scripts test analyze report  (default: all, in that order)
# The review phase is interactive unless runs/<run-id>/review.json already labels every test case.
# ANALYZE_WORKERS=3 runs the analyze phase as 3 parallel workers (scripts/analyze-parallel.sh).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

RUN="${1:?usage: run-all.sh <run-id> [phase...]}"
shift
PHASES=("${@:-generate review specs scripts test analyze report}")
PHASES=(${PHASES[*]})

MODULES=(${MODULES:-REQ-TIMELINE REQ-OUTPUT REQ-LAYER REQ-TRANSITION REQ-AUDIO})
MUTATIONS=(${MUTATIONS:-mut-01 mut-02 mut-03 mut-04 mut-05 mut-06})
FAULTS=(${FAULTS:-missing_fixture wrong_assertion missing_ffmpeg})
SUITES=(${SUITES:-baseline generated})

qc() { docker compose run --rm -T qc "$@"; }
step() { printf '\n==> [%s] %s\n' "$(date '+%H:%M:%S')" "$*"; }

for phase in "${PHASES[@]}"; do
  case "$phase" in
    generate)
      reqs=()
      for req in "${MODULES[@]}"; do reqs+=("requirements/$req.md"); done
      step "gen-cases ${MODULES[*]}"
      qc gen-cases --req "${reqs[@]}" --run "$RUN" || echo "gen-cases reported failures (see output above)"
      ;;
    review)
      step "review"
      docker compose run --rm qc review --run "$RUN"
      ;;
    specs)
      step "build-specs"
      qc build-specs --run "$RUN"
      ;;
    scripts)
      step "gen-scripts"
      qc gen-scripts --run "$RUN" || echo "some scripts failed to generate (see output above)"
      ;;
    test)
      for suite in "${SUITES[@]}"; do
        step "test $suite main"
        qc test --suite "$suite" --run "$RUN" --editly-ref main || true
        for fault in "${FAULTS[@]}"; do
          step "test $suite main --fault $fault"
          qc test --suite "$suite" --run "$RUN" --editly-ref main --fault "$fault" || true
        done
      done
      for mut in "${MUTATIONS[@]}"; do
        step "switch $mut"
        qc bash scripts/switch-mutation.sh "$mut"
        for suite in "${SUITES[@]}"; do
          step "test $suite $mut"
          qc test --suite "$suite" --run "$RUN" --editly-ref "$mut" || true
        done
      done
      step "switch main"
      qc bash scripts/switch-mutation.sh main
      ;;
    analyze)
      step "analyze"
      if [[ "${ANALYZE_WORKERS:-1}" -gt 1 ]]; then
        bash scripts/analyze-parallel.sh "$RUN" "$ANALYZE_WORKERS"
      else
        qc analyze --run "$RUN" || echo "some analyses failed (see output above)"
      fi
      ;;
    report)
      step "metrics + report"
      qc metrics
      qc report --format csv
      qc report --format html
      ;;
    *)
      echo "unknown phase: $phase" >&2
      exit 1
      ;;
  esac
done
