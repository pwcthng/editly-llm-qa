import { describe, it } from "vitest";
import { runSpec } from "../../../src/runner/index.js";
import { assertAll, expectColor, expectDecodable, expectDuration, expectExit, expectSize } from "../../../src/validators/index.js";

describe("TC-M3-02", () => {
  it("TC-M3-02 image layer shows a still image", async () => {
    const run = await runSpec("TC-M3-02", "runs/r01/specs/TC-M3-02.json5");
    await assertAll([
      expectExit(run, 0),
      expectDecodable(run),
      expectDuration(run, 2, 0.1),
      expectSize(run, 320, 240),
      expectColor(run, 1, "#FF0000", { region: "center", tolerance: 20 }),
    ]);
  }, 180_000);
});
