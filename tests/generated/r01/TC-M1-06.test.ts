import { describe, it } from "vitest";
import { runSpec } from "../../../src/runner/index.js";
import { assertAll, expectExit } from "../../../src/validators/index.js";

describe("TC-M1-06", () => {
  it("TC-M1-06 Clip must have at least one layer", async () => {
    const run = await runSpec("TC-M1-06", "runs/r01/specs/TC-M1-06.json5");
    await assertAll([
      expectExit(run, 1),
    ]);
  }, 180_000);
});
