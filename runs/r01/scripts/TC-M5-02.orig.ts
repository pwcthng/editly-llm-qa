import { describe, it } from "vitest";
import { runSpec } from "../../../src/runner/index.js";
import { assertAll, expectExit, expectDuration, expectFps, expectHasAudio, expectFrequency } from "../../../src/validators/index.js";

describe("TC-M5-02", () => {
  it("TC-M5-02 keepSourceAudio: true keeps audio of video layers", async () => {
    const run = await runSpec("TC-M5-02", "runs/r01/specs/TC-M5-02.json5");
    await assertAll([
      expectExit(run, 0),
      expectDuration(run, 2, 0.1),
      expectFps(run, 25, 0.01),
      expectHasAudio(run, true),
      expectFrequency(run, 440, 20),
    ]);
  }, 180_000);
});
