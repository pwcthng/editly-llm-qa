import { describe, it } from "vitest";
import { runSpec } from "../../../src/runner/index.js";
import { assertAll, expectExit, expectDuration, expectFps, expectHasAudio, expectMeanVolume, expectFrequency, expectSilent } from "../../../src/validators/index.js";

describe("TC-M5-05", () => {
  it("TC-M5-05 Arbitrary audio tracks with start offset", async () => {
    const run = await runSpec("TC-M5-05", "runs/r01/specs/TC-M5-05.json5");
    await assertAll([
      expectExit(run, 0),
      expectDuration(run, 2, 0.1),
      expectFps(run, 25),
      expectHasAudio(run, true),
      expectFrequency(run, 440, 20),
      expectSilent(run, { start: 0.1, end: 0.8 }),
      expectMeanVolume(run, undefined, undefined, { start: 1.2, end: 1.8 }),
    ]);
  }, 180_000);
});
