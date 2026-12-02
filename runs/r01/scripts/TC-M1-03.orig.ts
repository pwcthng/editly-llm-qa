import { describe, it } from "vitest";
import { runSpec } from "../../../src/runner/index.js";
import { assertAll, expectExit, expectDuration } from "../../../src/validators/index.js";

describe("TC-M1-03", () => {
  it("TC-M1-03 Default clip duration", async () => {
    const run = await runSpec("TC-M1-03", "runs/r01/specs/TC-M1-03.json5");
    await assertAll([
      expectExit(run, 0),
      expectDuration(run, 4, 0.1),
    ]);
  }, 180_000);
});
