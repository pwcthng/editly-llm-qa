import { describe, it } from "vitest";
import { runSpec } from "../../../src/runner/index.js";
import { assertAll, expectColor, expectDecodable, expectDuration, expectExit, expectSize } from "../../../src/validators/index.js";

describe("TC-M3-01", () => {
  it("TC-M3-01 fill-color layer fills the frame", async () => {
    const run = await runSpec("TC-M3-01", "runs/r01/specs/TC-M3-01.json5");
    await assertAll([
      expectExit(run, 0),
      expectDecodable(run),
      expectDuration(run, 2, 0.1),
      expectSize(run, 320, 240),
      expectColor(run, 1, "#00FF00", { region: "center", tolerance: 20 }),
    ]);
  }, 180_000);
});
