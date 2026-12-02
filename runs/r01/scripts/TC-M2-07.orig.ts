import { describe, it } from "vitest";
import { runSpec } from "../../../src/runner/index.js";
import { assertAll, expectColor, expectDecodable, expectDuration, expectExit, expectSize } from "../../../src/validators/index.js";

describe("TC-M2-07", () => {
  it("TC-M2-07 Resize mode contain", async () => {
    const run = await runSpec("TC-M2-07", "runs/r01/specs/TC-M2-07.json5");
    await assertAll([
      expectExit(run, 0),
      expectDecodable(run),
      expectDuration(run, 2, 0.1),
      expectSize(run, 320, 240),
      expectColor(run, 1, "#FF00FF", { region: "center", tolerance: 20 }),
    ]);
  }, 180_000);
});
