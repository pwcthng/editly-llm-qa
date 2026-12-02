import { join } from "node:path";
import { describe, it } from "vitest";
import { paths } from "../../src/config.js";
import { loadBaselineCases } from "../../src/generator/load.js";
import { runSpec } from "../../src/runner/index.js";
import { writeSpec } from "../../src/spec/builder.js";
import { assertAll, assertionsFor } from "../../src/validators/index.js";

export async function defineBaseline(casesFile: string, name: string): Promise<void> {
  const cases = await loadBaselineCases(casesFile);
  const execDir = paths.exec();
  describe(name, () => {
    for (const tc of cases) {
      it(`${tc.test_id} ${tc.title}`, async () => {
        const { specPath } = await writeSpec(tc, join(execDir, "specs"), join(execDir, "out"));
        const run = await runSpec(tc.test_id, specPath);
        await assertAll(assertionsFor(run, tc));
      }, 180_000);
    }
  });
}
