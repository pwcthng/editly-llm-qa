import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { paths } from "../config.js";
import { AssertionResult } from "../schemas/index.js";
import { writeJson } from "../util.js";
import type { MaybeAsync } from "./common.js";

class QcAssertionError extends Error {
  override name = "QcAssertionError";
  constructor(readonly failures: AssertionResult[]) {
    super(
      `QcAssertionError: ${failures.length} assertion(s) failed\n` +
        failures
          .map(
            (f) =>
              `  [${f.layer}] ${f.name}: expected ${JSON.stringify(f.expected)}, actual ${JSON.stringify(f.actual)}${f.message ? ` (${f.message})` : ""}`,
          )
          .join("\n"),
    );
  }
}

const written = new Set<string>();

async function record(results: AssertionResult[]): Promise<void> {
  const byTest = new Map<string, AssertionResult[]>();
  for (const r of results) byTest.set(r.test_id, [...(byTest.get(r.test_id) ?? []), r]);
  for (const [testId, items] of byTest) {
    const file = join(paths.exec(), "assertions", `${testId}.json`);
    const previous =
      written.has(file) && existsSync(file)
        ? (JSON.parse(readFileSync(file, "utf8")) as AssertionResult[])
        : [];
    await writeJson(file, [...previous, ...items]);
    written.add(file);
  }
}

export async function collect(results: MaybeAsync<AssertionResult>[]): Promise<AssertionResult[]> {
  return (await Promise.all(results)).map((r) => AssertionResult.parse(r));
}

export async function assertAll(
  results: MaybeAsync<AssertionResult>[],
): Promise<AssertionResult[]> {
  const resolved = await collect(results);
  await record(resolved);
  const failures = resolved.filter((r) => !r.passed);
  if (failures.length) throw new QcAssertionError(failures);
  return resolved;
}
