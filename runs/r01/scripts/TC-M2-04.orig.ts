import { describe, it } from "vitest";
import { runSpec } from "../../../src/runner/index.js";
import { assertAll, expectExit, expectDuration, expectSize } from "../../../src/validators/index.js";

describe("TC-M2-04", () => {
  it("TC-M2-04 Default size from the first video", async () => {
    const run = await runSpec("TC-M2-04", "runs/r01/specs/TC-M2-04.json5");
    await assertAll([
      expectExit(run, 0),
      expectDuration(run, 2, 0.1),
      expectSize(run, 320, 240),
    ]);
  }, 180_000);
});
