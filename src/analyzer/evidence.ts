import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { z } from "zod";
import { config } from "../config.js";
import { loadBaselineCases, loadTestCases } from "../generator/load.js";
import {
  AssertionResult,
  RunResult,
  type ExecSummary,
  type ExecTestEntry,
  type TestCase,
} from "../schemas/index.js";
import { readJsonIfExists, tail } from "../util.js";
import { colorAt, probe, toneFrequency, volume, type MediaMeta } from "../validators/index.js";

export interface FrameSample {
  time: number;
  region: string;
  expected: string;
  actual: string | null;
}

export interface Evidence {
  test_id: string;
  run_id: string;
  exec: string;
  suite: string;
  editly_ref: string;
  fault?: string;
  testcase: TestCase | null;
  spec: string | null;
  script: string | null;
  run: RunResult | null;
  meta: MediaMeta | null;
  assertions: AssertionResult[];
  frames: FrameSample[];
  audio: { mean_db: number | null; max_db: number | null; frequency_hz: number | null } | null;
  failure_messages: string[];
}

const STDERR_LIMIT = 4000;
const STDOUT_LIMIT = 1500;

async function findTestCase(
  runId: string,
  suite: string,
  testId: string,
): Promise<TestCase | null> {
  const cases = suite === "baseline" ? await loadBaselineCases() : await loadTestCases(runId);
  return cases.find((c) => c.test_id === testId) ?? null;
}

async function safe<T>(fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch {
    return null;
  }
}

export async function gatherEvidence(
  runId: string,
  execDir: string,
  summary: ExecSummary,
  entry: ExecTestEntry,
): Promise<Evidence> {
  const testId = entry.test_id;
  const rawRun = await readJsonIfExists(join(execDir, "runs", `${testId}.json`), RunResult);
  const run = rawRun
    ? {
        ...rawRun,
        stderr: tail(rawRun.stderr, STDERR_LIMIT),
        stdout: tail(rawRun.stdout, STDOUT_LIMIT),
      }
    : null;
  const assertions =
    (await readJsonIfExists(
      join(execDir, "assertions", `${testId}.json`),
      z.array(AssertionResult),
    )) ?? [];
  const testcase = await findTestCase(runId, summary.suite, testId);
  const specPath = run ? resolve(config.root, run.spec_path) : null;
  const spec = specPath && existsSync(specPath) ? await readFile(specPath, "utf8") : null;
  const scriptPath = resolve(config.root, entry.file);
  const script =
    summary.suite === "generated" && existsSync(scriptPath)
      ? await readFile(scriptPath, "utf8")
      : null;

  const output = run && run.exit_code === 0 && existsSync(run.output_path) ? run.output_path : null;
  const meta = output ? await safe(() => probe(output)) : null;

  const frames: FrameSample[] = [];
  if (output && testcase) {
    for (const check of testcase.expected.frame_checks) {
      const rgb = await safe(() => colorAt(output, check.time, check.region));
      frames.push({
        time: check.time,
        region: check.region,
        expected: check.color,
        actual: rgb?.hex ?? null,
      });
    }
  }

  let audio: Evidence["audio"] = null;
  if (output && meta && meta.audioStreams > 0) {
    const stats = await safe(() => volume(output));
    const freq = await safe(() => toneFrequency(output));
    audio = { mean_db: stats?.meanDb ?? null, max_db: stats?.maxDb ?? null, frequency_hz: freq };
  }

  return {
    test_id: testId,
    run_id: runId,
    exec: basename(execDir),
    suite: summary.suite,
    editly_ref: summary.editly_ref,
    fault: summary.fault,
    testcase,
    spec,
    script,
    run,
    meta,
    assertions,
    frames,
    audio,
    failure_messages: entry.failure_messages.map((m) => tail(m, 2000)),
  };
}

export function promptEvidence(e: Evidence): Record<string, unknown> {
  const { run_id: _r, exec: _e, editly_ref: _ref, fault: _f, run, ...rest } = e;
  return {
    ...rest,
    run: run && {
      exit_code: run.exit_code,
      timed_out: run.timed_out,
      duration_ms: run.duration_ms,
      stdout_tail: run.stdout,
      stderr_tail: run.stderr,
    },
  };
}
