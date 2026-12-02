import { describe, it } from "vitest";
import { runSpec } from "../../../src/runner/index.js";
import { assertAll, expectExit, expectDuration, expectSize } from "../../../src/validators/index.js";

describe("TC-M2-01", () => {
  it("TC-M2-01 Explicit width and height", async () => {
    const run = await runSpec("TC-M2-01", "runs/r01/specs/TC-M2-01.json5");
    await assertAll([
      expectExit(run, 0),
      expectDuration(run, 2, 0.1),
      expectSize(run, 640, 480),
    ]);
  }, 180_000);
});
