import { join } from "node:path";
import { config } from "../../src/config.js";
import type { RunResult } from "../../src/schemas/index.js";

export function fakeRun(file: string, overrides: Partial<RunResult> = {}): RunResult {
  return {
    test_id: "TC-M1-01",
    exit_code: 0,
    stdout: "",
    stderr: "",
    duration_ms: 0,
    output_path: file,
    timed_out: false,
    spec_path: "spec.json5",
    editly_ref: "main",
    editly_commit: "test",
    cache_key: "test",
    cached: false,
    ...overrides,
  };
}

export const fixture = (path: string): string => join(config.fixturesDir, path);
