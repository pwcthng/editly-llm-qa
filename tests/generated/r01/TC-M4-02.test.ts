import { describe, it } from "vitest";
import { runSpec } from "../../../src/runner/index.js";
import { assertAll, expectExit, expectDuration, expectSize, expectFps } from "../../../src/validators/index.js";

describe("TC-M4-02", () => {
  it("TC-M4-02 Disable transition between two clips", async () => {
    const run = await runSpec("TC-M4-02", "runs/r01/specs/TC-M4-02.json5");
    await assertAll([
      expectExit(run, 0),
      expectDuration(run, 5, 0.1),
      expectSize(run, 320, 240),
      expectFps(run, 25),
    ]);
  }, 180_000);
});
