import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { AnalysisRecord } from "../analyzer/failure.js";
import { config, paths } from "../config.js";
import { loadRequirements, loadReview, loadTestCaseFiles } from "../generator/load.js";
import { ScriptIndex } from "../generator/script.js";
import { loadExecSummary } from "../runner/suite.js";
import {
  ExecSummary,
  GroundTruth,
  LlmLogEntry,
  RunResult,
  type GroundTruthEntry,
  type RunMetrics,
} from "../schemas/index.js";
import {
  listDirs,
  listFiles,
  mean,
  ratio,
  readJson,
  readJsonIfExists,
  readJsonl,
  stddev,
} from "../util.js";

export async function loadGroundTruth(): Promise<GroundTruth> {
  return (await readJsonIfExists(join(config.dataDir, "ground-truth.json"), GroundTruth)) ?? [];
}

export async function loadExecs(
  runId: string,
): Promise<{ name: string; dir: string; summary: ExecSummary }[]> {
  const root = join(paths.run(runId), "exec");
  const result = [];
  for (const name of await listDirs(root)) {
    const dir = join(root, name);
    const summary = await loadExecSummary(dir);
    if (summary) result.push({ name, dir, summary });
  }
  return result;
}

const isFailure = (status: string) => status === "failed" || status === "error";

export function falsePositiveRate(main: ExecSummary | undefined): number | null {
  if (!main) return null;
  const executed = main.tests.filter((t) => t.executable);
  return ratio(executed.filter((t) => t.status === "failed").length, executed.length);
}

export function mutationDetectionRate(
  main: ExecSummary | undefined,
  mutants: ExecSummary[],
): number | null {
  if (!main || !mutants.length) return null;
  const passedOnMain = new Set(
    main.tests.filter((t) => t.status === "passed").map((t) => t.test_id),
  );
  const detected = mutants.filter((m) =>
    m.tests.some((t) => passedOnMain.has(t.test_id) && isFailure(t.status)),
  );
  return ratio(detected.length, mutants.length);
}

export function expectedCategory(
  gt: GroundTruthEntry[],
  summary: ExecSummary,
): GroundTruthEntry | undefined {
  if (summary.fault) return gt.find((g) => g.kind === "injected" && g.fault === summary.fault);
  return gt.find(
    (g) =>
      g.kind === "mutation" &&
      g.editly_ref &&
      (summary.editly_ref === g.editly_ref || g.editly_ref.startsWith(`${summary.editly_ref}-`)),
  );
}

export async function computeRunMetrics(runId: string): Promise<RunMetrics> {
  const [files, review, requirements, groundTruth, execs] = await Promise.all([
    loadTestCaseFiles(runId),
    loadReview(runId),
    loadRequirements(),
    loadGroundTruth(),
    loadExecs(runId),
  ]);

  const cases = files.flatMap((f) => f.test_cases);
  const labels = cases.map((tc) => review[tc.test_id]?.label);
  const reviewed = labels.filter(Boolean).length;
  const valid = labels.filter((l) => l === "valid").length;
  const minorFix = labels.filter((l) => l === "minor_fix").length;
  const rejected = labels.filter((l) => l === "rejected").length;

  const modules = new Set(files.map((f) => f.module));
  const reqIds = requirements.filter((r) => modules.has(r.module)).flatMap((r) => r.ids);
  const covered = new Set(
    cases.filter((tc) => review[tc.test_id]?.label !== "rejected").map((tc) => tc.requirement_id),
  );

  const scriptIndex =
    (await readJsonIfExists(join(paths.scripts(runId), "index.json"), ScriptIndex)) ?? {};
  const scripts = Object.values(scriptIndex);
  let fixed = 0;
  for (const s of scripts) {
    const current = join(config.root, s.path);
    const original = join(config.root, s.original);
    if (!existsSync(current) || !existsSync(original)) continue;
    if ((await readFile(current, "utf8")) !== (await readFile(original, "utf8"))) fixed++;
  }
  const firstRun = await readJsonIfExists(
    join(paths.scripts(runId), "first-run.json"),
    ExecSummary,
  );
  const executableIds = new Set(
    firstRun?.tests.filter((t) => t.executable).map((t) => t.test_id) ?? [],
  );

  const bySuite = (suite: string) => {
    const own = execs.filter((e) => e.summary.suite === suite && !e.summary.fault);
    const main = own.find((e) => e.summary.editly_ref === "main")?.summary;
    const mutants = own
      .filter((e) => e.summary.editly_ref !== "main" && expectedCategory(groundTruth, e.summary))
      .map((e) => e.summary);
    return { fp: falsePositiveRate(main), mdr: mutationDetectionRate(main, mutants) };
  };
  const a = bySuite("baseline");
  const b = bySuite("generated");

  let classified = 0;
  let correct = 0;
  for (const e of execs) {
    const truth = expectedCategory(groundTruth, e.summary);
    if (!truth) continue;
    for (const f of await listFiles(join(e.dir, "analysis"), /\.json$/)) {
      const record = await readJson(join(e.dir, "analysis", f), AnalysisRecord);
      classified++;
      if (record.analysis.category === truth.category) correct++;
    }
  }

  const llm = (await readJsonl(paths.llmLog(runId))).map((l) => LlmLogEntry.parse(l));
  let renderMs = 0;
  for (const e of execs) {
    for (const f of await listFiles(join(e.dir, "runs"), /\.json$/)) {
      const run = await readJson(join(e.dir, "runs", f), RunResult);
      if (!run.cached) renderMs += run.duration_ms;
    }
  }

  return {
    run_id: runId,
    testcase_total: cases.length,
    testcase_valid: valid,
    testcase_minor_fix: minorFix,
    testcase_rejected: rejected,
    testcase_validity: ratio(valid + minorFix, reviewed),
    requirement_coverage: ratio(
      [...covered].filter((id) => reqIds.includes(id)).length,
      reqIds.length,
    ),
    scripts_total: scripts.length,
    executable_rate: firstRun
      ? ratio(scripts.filter((s) => executableIds.has(s.test_id)).length, scripts.length)
      : null,
    manual_fix_rate: ratio(fixed, scripts.length),
    mutation_detection_rate_a: a.mdr,
    mutation_detection_rate_b: b.mdr,
    false_positive_rate_a: a.fp,
    false_positive_rate_b: b.fp,
    classification_accuracy: ratio(correct, classified),
    classified_failures: classified,
    llm_calls: llm.length,
    llm_tokens: llm.reduce((acc, l) => acc + l.tokens.total, 0),
    llm_latency_ms: llm.reduce((acc, l) => acc + l.latency_ms, 0),
    render_ms: renderMs,
  };
}

export async function listRuns(): Promise<string[]> {
  return (await listDirs(config.runsDir)).filter((d) => d !== "report");
}

export type SummaryRow = Record<string, string | number | null>;

export function aggregate(rows: RunMetrics[]): SummaryRow[] {
  if (!rows.length) return [];
  const keys = Object.keys(rows[0]!).filter((k) => k !== "run_id") as (keyof RunMetrics)[];
  const stat = (fn: (v: number[]) => number | null, label: string): SummaryRow => ({
    run_id: label,
    ...Object.fromEntries(
      keys.map((k) => {
        const values = rows.map((r) => r[k]).filter((v): v is number => typeof v === "number");
        return [k, values.length ? fn(values) : null];
      }),
    ),
  });
  return [...(rows as unknown as SummaryRow[]), stat(mean, "mean"), stat(stddev, "std")];
}
