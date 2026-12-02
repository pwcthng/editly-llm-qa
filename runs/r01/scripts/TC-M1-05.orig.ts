import { describe, it } from "vitest";
import { runSpec } from "../../../src/runner/index.js";
import { assertAll, expectExit, expectDuration } from "../../../src/validators/index.js";

describe("TC-M1-05", () => {
  it("TC-M1-05 Video trimming with cutFrom / cutTo", async () => {
    const run = await runSpec("TC-M1-05", "runs/r01/specs/TC-M1-05.json5");
    await assertAll([
      expectExit(run, 0),
      expectDuration(run, 1, 0.1),
    ]);
  }, 180_000);
});
