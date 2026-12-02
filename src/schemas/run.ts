import { z } from "zod";
import { Oracle } from "./testcase.js";

export const RunResult = z.object({
  test_id: z.string(),
  exit_code: z.number().int(),
  stdout: z.string(),
  stderr: z.string(),
  duration_ms: z.number().nonnegative(),
  output_path: z.string(),
  timed_out: z.boolean(),
  spec_path: z.string(),
  editly_ref: z.string(),
  editly_commit: z.string(),
  cache_key: z.string(),
  cached: z.boolean().default(false),
});
export type RunResult = z.infer<typeof RunResult>;

export const AssertionResult = z.object({
  test_id: z.string(),
  layer: Oracle,
  name: z.string(),
  expected: z.unknown(),
  actual: z.unknown(),
  passed: z.boolean(),
  message: z.string().optional(),
});
export type AssertionResult = z.infer<typeof AssertionResult>;

const TestStatus = z.enum(["passed", "failed", "error", "skipped"]);

export const ExecTestEntry = z.object({
  test_id: z.string(),
  file: z.string(),
  title: z.string(),
  status: TestStatus,
  executable: z.boolean(),
  failure_messages: z.array(z.string()),
});
export type ExecTestEntry = z.infer<typeof ExecTestEntry>;

export const ExecSummary = z.object({
  run_id: z.string(),
  suite: z.string(),
  editly_ref: z.string(),
  fault: z.string().optional(),
  started_at: z.string(),
  finished_at: z.string(),
  tests: z.array(ExecTestEntry),
});
export type ExecSummary = z.infer<typeof ExecSummary>;
