import { describe, it } from "vitest";
import { runSpec } from "../../../src/runner/index.js";
import { assertAll, expectExit } from "../../../src/validators/index.js";

describe("TC-M5-08", () => {
  it("TC-M5-08 missing audio file stops with a non-zero exit code", async () => {
    const run = await runSpec("TC-M5-08", "runs/r01/specs/TC-M5-08.json5");
    await assertAll([
      expectExit(run, 1),
    ]);
  }, 180_000);
});
