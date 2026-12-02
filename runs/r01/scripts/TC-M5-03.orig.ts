import { describe, it } from "vitest";
import { runSpec } from "../../../src/runner/index.js";
import { assertAll, expectExit, expectDuration, expectFps, expectHasAudio, expectFrequency } from "../../../src/validators/index.js";

describe("TC-M5-03", () => {
  it("TC-M5-03 background audio file adds an audio track for the whole video", async () => {
    const run = await runSpec("TC-M5-03", "runs/r01/specs/TC-M5-03.json5");
    await assertAll([
      expectExit(run, 0),
      expectDuration(run, 2, 0.1),
      expectFps(run, 25),
      expectHasAudio(run),
      expectFrequency(run, 440, 20),
    ]);
  }, 180_000);
});
