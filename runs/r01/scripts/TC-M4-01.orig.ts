import { describe, it } from "vitest";
import { runSpec } from "../../../src/runner/index.js";
import { assertAll, expectColor, expectDecodable, expectDuration, expectExit, expectSize, expectFps } from "../../../src/validators/index.js";

describe("TC-M4-01", () => {
  it("TC-M4-01 Fade transition between two clips", async () => {
    const run = await runSpec("TC-M4-01", "runs/r01/specs/TC-M4-01.json5");
    await assertAll([
      expectExit(run, 0),
      expectDecodable(run),
      expectDuration(run, 4.5, 0.1),
      expectSize(run, 320, 240),
      expectFps(run, 25, 0.01),
      expectColor(run, 1, "#FF0000", { region: "center", tolerance: 20 }),
      expectColor(run, 3, "#00FF00", { region: "center", tolerance: 20 }),
    ]);
  }, 180_000);
});
