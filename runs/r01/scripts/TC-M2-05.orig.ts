import { describe, it } from "vitest";
import { runSpec } from "../../../src/runner/index.js";
import { assertAll, expectExit, expectDuration, expectSize, expectMeta } from "../../../src/validators/index.js";

describe("TC-M2-05", () => {
  it("TC-M2-05 Width only", async () => {
    const run = await runSpec("TC-M2-05", "runs/r01/specs/TC-M2-05.json5");
    await assertAll([
      expectExit(run, 0),
      expectDuration(run, 2, 0.1),
      expectSize(run, 640, 480),
      expectMeta(run, { width: 640, height: 480 }),
    ]);
  }, 180_000);
});
