import type { AssertionResult, RunResult } from "../schemas/index.js";
import { assertion } from "./common.js";

export function expectExit(run: RunResult, code: number): AssertionResult {
  const passed = !run.timed_out && run.exit_code === code;
  return assertion(
    run,
    "EXIT",
    "exit_code",
    code,
    run.exit_code,
    passed,
    run.timed_out ? "timed out" : undefined,
  );
}

export function expectStderr(run: RunResult, text: string): AssertionResult {
  const haystack = `${run.stderr}\n${run.stdout}`.toLowerCase();
  const passed = haystack.includes(text.toLowerCase());
  return assertion(
    run,
    "EXIT",
    "stderr_contains",
    text,
    passed ? text : run.stderr.slice(-500),
    passed,
  );
}

export function expectNoTimeout(run: RunResult): AssertionResult {
  return assertion(run, "EXIT", "no_timeout", false, run.timed_out, !run.timed_out);
}
