import { existsSync } from "node:fs";
import type { AssertionResult, Oracle, RunResult } from "../schemas/index.js";

export type MaybeAsync<T> = T | Promise<T>;

export function assertion(
  run: Pick<RunResult, "test_id">,
  layer: Oracle,
  name: string,
  expected: unknown,
  actual: unknown,
  passed: boolean,
  message?: string,
): AssertionResult {
  return {
    test_id: run.test_id,
    layer,
    name,
    expected,
    actual,
    passed,
    ...(message ? { message } : {}),
  };
}

export function missingOutput(
  run: RunResult,
  layer: Oracle,
  name: string,
  expected: unknown,
): AssertionResult | undefined {
  if (run.exit_code === 0 && existsSync(run.output_path)) return undefined;
  return assertion(
    run,
    layer,
    name,
    expected,
    null,
    false,
    `no output file (exit_code=${run.exit_code})`,
  );
}

export function errorResult(
  run: RunResult,
  layer: Oracle,
  name: string,
  expected: unknown,
  err: unknown,
): AssertionResult {
  return assertion(run, layer, name, expected, null, false, (err as Error).message ?? String(err));
}

export const round = (n: number, digits = 3): number => Number(n.toFixed(digits));
