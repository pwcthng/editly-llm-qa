import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { config } from "../../src/config.js";
import { typecheck } from "../../src/generator/typecheck.js";

const testPath = join(config.root, "tests", "generated", "r00", "TC-M2-05.test.ts");

const script = (validators: string, calls: string) => `import { describe, it } from "vitest";
import { runSpec } from "../../../src/runner/index.js";
import { ${validators} } from "../../../src/validators/index.js";

describe("TC-M2-05", () => {
  it("TC-M2-05 width only", async () => {
    const run = await runSpec("TC-M2-05", "runs/r00/specs/TC-M2-05.json5");
    await assertAll([
${calls}
    ]);
  }, 180_000);
});
`;

describe("typecheck", () => {
  it("accepts a script that uses the validator API", () => {
    const code = script(
      "assertAll, expectExit, expectSize",
      "      expectExit(run, 0),\n      expectSize(run, 640, 480),",
    );
    expect(typecheck(testPath, code)).toEqual([]);
  });

  it("reports validators that do not exist", () => {
    const code = script(
      "assertAll, expectExit, expectMeta",
      "      expectExit(run, 0),\n      expectMeta(run, { width: 640, height: 480 }),",
    );
    const errors = typecheck(testPath, code);
    expect(
      errors.some((e) => e.includes("has no exported member") && e.includes("expectMeta")),
    ).toBe(true);
  }, 30_000);

  it("reports wrong arguments", () => {
    const code = script("assertAll, expectSize", '      expectSize(run, "640x480"),');
    expect(typecheck(testPath, code).some((e) => e.startsWith("TS2554"))).toBe(true);
  }, 30_000);
});
