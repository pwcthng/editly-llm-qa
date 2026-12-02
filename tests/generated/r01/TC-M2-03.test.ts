import { describe, it } from "vitest";
import { runSpec } from "../../../src/runner/index.js";
import { assertAll, expectExit, expectDuration, expectFps } from "../../../src/validators/index.js";

describe("TC-M2-03", () => {
  it("TC-M2-03 Default frame rate", async () => {
    const run = await runSpec("TC-M2-03", "runs/r01/specs/TC-M2-03.json5");
    await assertAll([
      expectExit(run, 0),
      expectDuration(run, 2, 0.1),
      expectFps(run, 25, 0.01),
    ]);
  }, 180_000);
});
