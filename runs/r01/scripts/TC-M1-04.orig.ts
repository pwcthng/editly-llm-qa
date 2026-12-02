import { describe, it } from "vitest";
import { runSpec } from "../../../src/runner/index.js";
import { assertAll, expectExit, expectDuration } from "../../../src/validators/index.js";

describe("TC-M1-04", () => {
  it("TC-M1-04 Duration from the first video layer", async () => {
    const run = await runSpec("TC-M1-04", "runs/r01/specs/TC-M1-04.json5");
    await assertAll([
      expectExit(run, 0),
      expectDuration(run, 1, 0.1),
    ]);
  }, 180_000);
});
