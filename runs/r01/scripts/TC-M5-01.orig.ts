import { describe, it } from "vitest";
import { runSpec } from "../../../src/runner/index.js";
import { assertAll, expectExit, expectDuration, expectSize, expectStreams, expectHasAudio } from "../../../src/validators/index.js";

describe("TC-M5-01", () => {
  it("TC-M5-01 No audio sources means no audio stream", async () => {
    const run = await runSpec("TC-M5-01", "runs/r01/specs/TC-M5-01.json5");
    await assertAll([
      expectExit(run, 0),
      expectDuration(run, 2, 0.1),
      expectSize(run, 320, 240),
      expectStreams(run, { video: 1, audio: 0 }),
      expectHasAudio(run, false),
    ]);
  }, 180_000);
});
