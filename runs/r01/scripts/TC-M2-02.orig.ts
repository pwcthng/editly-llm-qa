import { describe, it } from "vitest";
import { runSpec } from "../../../src/runner/index.js";
import { assertAll, expectExit, expectDuration, expectFps } from "../../../src/validators/index.js";

describe("TC-M2-02", () => {
  it("TC-M2-02 Explicit frame rate", async () => {
    const run = await runSpec("TC-M2-02", "runs/r01/specs/TC-M2-02.json5");
    await assertAll([
      expectExit(run, 0),
      expectDuration(run, 2, 0.1),
      expectFps(run, 30),
    ]);
  }, 180_000);
});
