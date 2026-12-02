import { readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { z } from "zod";
import { config, paths } from "../config.js";
import { Review, TestCase, TestCaseFile } from "../schemas/index.js";
import { listFiles, readJsonIfExists } from "../util.js";

export async function loadTestCaseFiles(runId: string): Promise<TestCaseFile[]> {
  const dir = paths.testcases(runId);
  const files = await listFiles(dir, /\.json$/);
  return Promise.all(
    files.map(async (f) => TestCaseFile.parse(JSON.parse(await readFile(join(dir, f), "utf8")))),
  );
}

export async function loadTestCases(runId: string): Promise<TestCase[]> {
  return (await loadTestCaseFiles(runId)).flatMap((f) => f.test_cases);
}

export async function loadReview(runId: string): Promise<Review> {
  return (await readJsonIfExists(paths.review(runId), Review)) ?? {};
}

export async function loadAcceptedTestCases(runId: string): Promise<TestCase[]> {
  const [cases, review] = await Promise.all([loadTestCases(runId), loadReview(runId)]);
  return cases.filter((tc) => review[tc.test_id]?.label !== "rejected");
}

const baselineCasesDir = (): string => join(config.testsDir, "baseline", "cases");

export async function loadBaselineCases(file?: string): Promise<TestCase[]> {
  const dir = baselineCasesDir();
  const files = file ? [basename(file)] : await listFiles(dir, /\.json$/);
  const lists = await Promise.all(
    files.map(async (f) =>
      z.array(TestCase).parse(JSON.parse(await readFile(join(dir, f), "utf8"))),
    ),
  );
  return lists.flat();
}

interface RequirementDoc {
  file: string;
  module: string;
  ids: string[];
  text: string;
}

export async function loadRequirement(file: string): Promise<RequirementDoc> {
  const text = await readFile(file, "utf8");
  const module = text.match(/^module:\s*(M[1-5])\s*$/m)?.[1];
  if (!module) throw new Error(`${file}: missing 'module: M<n>' line`);
  const ids = [...new Set(text.match(/REQ-[A-Z]+-\d{3}/g) ?? [])];
  return { file, module, ids, text };
}

export async function loadRequirements(): Promise<RequirementDoc[]> {
  const files = await listFiles(config.requirementsDir, /^REQ-.*\.md$/);
  return Promise.all(files.map((f) => loadRequirement(join(config.requirementsDir, f))));
}
