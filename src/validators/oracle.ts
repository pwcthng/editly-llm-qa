import type { AssertionResult, RunResult, TestCase } from "../schemas/index.js";
import {
  expectAudible,
  expectFrequency,
  expectHasAudio,
  expectMeanVolume,
  expectSilent,
} from "./audio.js";
import type { MaybeAsync } from "./common.js";
import { expectDecodable } from "./decode.js";
import { expectExit, expectStderr } from "./exit.js";
import { expectColor } from "./frame.js";
import { expectDuration, expectFps, expectSize } from "./meta.js";

export function assertionsFor(run: RunResult, tc: TestCase): MaybeAsync<AssertionResult>[] {
  const { expected, oracles } = tc;
  const results: MaybeAsync<AssertionResult>[] = [];
  const has = (o: TestCase["oracles"][number]) => oracles.includes(o);

  if (has("EXIT") || expected.exit_code !== 0) {
    results.push(expectExit(run, expected.exit_code));
    if (expected.stderr_contains) results.push(expectStderr(run, expected.stderr_contains));
  }
  if (expected.exit_code !== 0) return results;

  if (has("META")) {
    results.push(expectDecodable(run));
    if (expected.duration_seconds !== undefined)
      results.push(expectDuration(run, expected.duration_seconds, expected.tolerance_seconds));
    if (expected.width !== undefined && expected.height !== undefined)
      results.push(expectSize(run, expected.width, expected.height));
    if (expected.fps !== undefined) results.push(expectFps(run, expected.fps));
  }

  if (has("FRAME")) {
    for (const check of expected.frame_checks) {
      results.push(
        expectColor(run, check.time, check.color, {
          region: check.region,
          tolerance: check.tolerance,
        }),
      );
    }
  }

  const audio = expected.audio;
  if (has("AUDIO") && audio) {
    results.push(expectHasAudio(run, audio.present));
    if (audio.present) {
      if (audio.mean_volume_min_db !== undefined || audio.mean_volume_max_db !== undefined)
        results.push(expectMeanVolume(run, audio.mean_volume_min_db, audio.mean_volume_max_db));
      if (audio.frequency_hz !== undefined)
        results.push(
          expectFrequency(
            run,
            audio.frequency_hz,
            audio.frequency_tolerance_hz,
            audio.audible_ranges[0],
          ),
        );
      for (const range of audio.audible_ranges) results.push(expectAudible(run, range));
      for (const range of audio.silent_ranges) results.push(expectSilent(run, range));
    }
  }

  return results;
}
