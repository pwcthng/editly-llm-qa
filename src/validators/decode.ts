import type { AssertionResult, RunResult } from "../schemas/index.js";
import { exec } from "../util.js";
import { assertion, missingOutput } from "./common.js";

export async function decodeErrors(file: string): Promise<string> {
  const res = await exec("ffmpeg", ["-v", "error", "-i", file, "-f", "null", "-"], {
    timeoutMs: 120_000,
  });
  if (res.code !== 0) return res.stderr.trim() || `ffmpeg exited ${res.code}`;
  return res.stderr.trim();
}

export async function expectDecodable(run: RunResult): Promise<AssertionResult> {
  const missing = missingOutput(run, "META", "decodable", true);
  if (missing) return missing;
  const errors = await decodeErrors(run.output_path);
  return assertion(
    run,
    "META",
    "decodable",
    true,
    errors === "" ? true : errors.slice(0, 1000),
    errors === "",
  );
}
