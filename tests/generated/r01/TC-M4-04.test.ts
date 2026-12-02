import { describe, it } from "vitest";
import { runSpec } from "../../../src/runner/index.js";
import { assertAll, expectExit, expectDuration, expectSize, expectFps } from "../../../src/validators/index.js";

describe("TC-M4-04", () => {
  it("TC-M4-04 Transition duration clamping", async () => {
    const run = await runSpec("TC-M4-04", "runs/r01/specs/TC-M4-04.json5");
    await assertAll([
      expectExit(run, 0),
      expectDuration(run, 4, 0.1),
      expectSize(run, 320, 240),
      expectFps(run, 25),
    ]);
  }, 180_000);
});
