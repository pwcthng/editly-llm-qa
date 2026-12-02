import { describe, expect, it } from "vitest";
import {
  aggregate,
  expectedCategory,
  falsePositiveRate,
  mutationDetectionRate,
} from "../../src/metrics/compute.js";
import { parseCsv, toCsv } from "../../src/report/csv.js";
import type { ExecSummary, GroundTruthEntry, RunMetrics } from "../../src/schemas/index.js";
import { mean, ratio, stddev } from "../../src/util.js";

const summary = (
  ref: string,
  statuses: Record<string, "passed" | "failed" | "error">,
  fault?: string,
): ExecSummary => ({
  run_id: "r01",
  suite: "baseline",
  editly_ref: ref,
  ...(fault ? { fault } : {}),
  started_at: "",
  finished_at: "",
  tests: Object.entries(statuses).map(([test_id, status]) => ({
    test_id,
    file: "f",
    title: test_id,
    status,
    executable: status !== "error",
    failure_messages: [],
  })),
});

describe("metrics", () => {
  it("computes false positive rate over executable tests", () => {
    expect(
      falsePositiveRate(summary("main", { a: "passed", b: "failed", c: "passed", d: "error" })),
    ).toBeCloseTo(1 / 3);
    expect(falsePositiveRate(undefined)).toBeNull();
  });

  it("counts a mutant as detected when a test that passed on main fails", () => {
    const main = summary("main", { a: "passed", b: "failed" });
    const killed = summary("mut-01", { a: "failed", b: "failed" });
    const survived = summary("mut-02", { a: "passed", b: "failed" });
    expect(mutationDetectionRate(main, [killed, survived])).toBe(0.5);
    expect(mutationDetectionRate(main, [])).toBeNull();
  });

  it("maps exec summaries to ground truth", () => {
    const gt: GroundTruthEntry[] = [
      {
        id: "mut-06",
        kind: "mutation",
        editly_ref: "mut-06-clip-order",
        category: "rendering_defect",
        description: "",
        required: true,
      },
      {
        id: "inj-03",
        kind: "injected",
        fault: "missing_ffmpeg",
        category: "environment_error",
        description: "",
        required: true,
      },
    ];
    expect(expectedCategory(gt, summary("mut-06", {}))?.id).toBe("mut-06");
    expect(expectedCategory(gt, summary("mut-06-clip-order", {}))?.id).toBe("mut-06");
    expect(expectedCategory(gt, summary("main", {}, "missing_ffmpeg"))?.id).toBe("inj-03");
    expect(expectedCategory(gt, summary("main", {}))).toBeUndefined();
  });

  it("aggregates mean and sample std across runs", () => {
    const base = { testcase_total: 10, executable_rate: 0.8 } as unknown as RunMetrics;
    const rows = aggregate([
      { ...base, run_id: "r01", executable_rate: 0.8 },
      { ...base, run_id: "r02", executable_rate: 0.9 },
      { ...base, run_id: "r03", executable_rate: null },
    ] as RunMetrics[]);
    expect(rows.map((r) => r.run_id)).toEqual(["r01", "r02", "r03", "mean", "std"]);
    expect(rows[3]!.executable_rate).toBeCloseTo(0.85);
    expect(rows[4]!.executable_rate).toBeCloseTo(Math.sqrt(0.005));
    expect(rows[4]!.testcase_total).toBe(0);
  });

  it("has safe numeric helpers", () => {
    expect(mean([])).toBeNull();
    expect(stddev([5])).toBe(0);
    expect(ratio(1, 0)).toBeNull();
  });
});

describe("csv", () => {
  it("round-trips quoted fields", () => {
    const rows = [
      { a: "x,y", b: 'say "hi"', c: 1.23456, d: null },
      { a: "line\nbreak", b: "", c: 2, d: "z" },
    ];
    const parsed = parseCsv(toCsv(rows));
    expect(parsed).toEqual([
      { a: "x,y", b: 'say "hi"', c: "1.2346", d: "" },
      { a: "line\nbreak", b: "", c: "2", d: "z" },
    ]);
  });
});
