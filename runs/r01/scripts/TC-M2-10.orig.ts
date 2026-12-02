import { describe, it } from "vitest";
import { runSpec } from "../../../src/runner/index.js";
import { assertAll, expectExit, expectDuration, expectSize } from "../../../src/validators/index.js";

describe("TC-M2-10", () => {
  it("TC-M2-10 GIF output", async () => {
    const run = await runSpec("TC-M2-10", "runs/r01/specs/TC-M2-10.json5");
    await assertAll([
      expectExit(run, 0),
      expectDuration(run, 2, 0.15),
      expectSize(run, 320, 240),
    ]);
  }, 180_000);
});
