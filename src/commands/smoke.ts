import { join } from "node:path";
import { paths, type ExecContext } from "../config.js";
import { runSpec } from "../runner/editly.js";
import type { TestCase } from "../schemas/index.js";
import { writeSpec } from "../spec/builder.js";
import { assertionsFor, collect } from "../validators/index.js";

const SMOKE_CASE: TestCase = {
  test_id: "TC-M1-00",
  requirement_id: "REQ-TIMELINE-001",
  title: "Smoke: fill-color clip followed by a video clip",
  type: "positive",
  oracles: ["EXIT", "META", "FRAME"],
  input: {
    width: 320,
    height: 240,
    fps: 25,
    outFormat: "mp4",
    clips: [
      { duration: 1, layers: [{ type: "fill-color", color: "#0000FF" }] },
      { layers: [{ type: "video", fixture: "red_2s.mp4" }] },
    ],
  },
  expected: {
    exit_code: 0,
    duration_seconds: 3,
    tolerance_seconds: 0.1,
    width: 320,
    height: 240,
    fps: 25,
    frame_checks: [
      { time: 0.5, region: "center", color: "#0000FF", tolerance: 20 },
      { time: 2, region: "center", color: "#FF0000", tolerance: 20 },
    ],
  },
};

export async function smokeCommand(): Promise<boolean> {
  const ctx: ExecContext = { runId: "smoke", suite: "smoke", editlyRef: "local" };
  const dir = paths.exec(ctx);
  const { specPath } = await writeSpec(SMOKE_CASE, join(dir, "specs"), join(dir, "out"));
  const run = await runSpec(SMOKE_CASE.test_id, specPath, { ctx, noCache: true });
  const results = await collect(assertionsFor(run, SMOKE_CASE));
  console.log(`editly exit=${run.exit_code} in ${run.duration_ms} ms -> ${run.output_path}`);
  for (const r of results)
    console.log(
      `${r.passed ? "PASS" : "FAIL"} [${r.layer}] ${r.name} expected=${JSON.stringify(r.expected)} actual=${JSON.stringify(r.actual)}`,
    );
  if (run.exit_code !== 0) console.log(run.stderr.slice(-3000));
  return results.every((r) => r.passed);
}
