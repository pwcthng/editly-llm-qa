import { describe, it } from "vitest";
import { runSpec } from "../../../src/runner/index.js";
import { assertAll, expectExit, expectDuration } from "../../../src/validators/index.js";

describe("TC-M1-02", () => {
  it("TC-M1-02 Explicit clip duration", async () => {
    const run = await runSpec("TC-M1-02", "runs/r01/specs/TC-M1-02.json5");
    await assertAll([
      expectExit(run, 0),
      expectDuration(run, 3, 0.1),
    ]);
  }, 180_000);
});
