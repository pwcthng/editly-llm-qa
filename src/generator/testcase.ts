import { readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { config, paths } from "../config.js";
import { loadManifest } from "../fixtures.js";
import { completeValidated, toJsonSchema, type LlmClient } from "../llm/client.js";
import { loadPrompt } from "../llm/prompts.js";
import { TestCase, TestCaseList, type TestCaseFile } from "../schemas/index.js";
import { writeJson } from "../util.js";
import { loadRequirement } from "./load.js";

const TESTCASE_PROMPT_VERSION = "v1";

function fixtureNames(tc: TestCase): string[] {
  const names: string[] = [];
  for (const clip of tc.input.clips)
    for (const layer of clip.layers) if ("fixture" in layer) names.push(layer.fixture);
  if (tc.input.audioFile) names.push(tc.input.audioFile);
  for (const t of tc.input.audioTracks ?? []) names.push(t.fixture);
  return names;
}

export function testCaseListSchema(module: string, requirementIds: string[], fixtures: string[]) {
  return TestCaseList.superRefine((list, ctx) => {
    const seen = new Set<string>();
    list.test_cases.forEach((tc, i) => {
      const at = (...p: (string | number)[]) => ["test_cases", i, ...p];
      if (!tc.test_id.startsWith(`TC-${module}-`))
        ctx.addIssue({
          code: "custom",
          path: at("test_id"),
          message: `must start with TC-${module}-`,
        });
      if (seen.has(tc.test_id))
        ctx.addIssue({
          code: "custom",
          path: at("test_id"),
          message: `duplicate test_id ${tc.test_id}`,
        });
      seen.add(tc.test_id);
      if (!requirementIds.includes(tc.requirement_id))
        ctx.addIssue({
          code: "custom",
          path: at("requirement_id"),
          message: `unknown requirement; use one of ${requirementIds.join(", ")}`,
        });
      if (tc.type !== "negative") {
        for (const name of fixtureNames(tc))
          if (!fixtures.includes(name))
            ctx.addIssue({
              code: "custom",
              path: at("input"),
              message: `unknown fixture "${name}"; use one of ${fixtures.join(", ")}`,
            });
      }
    });
  });
}

interface GenerateCasesOptions {
  runId: string;
  reqFile: string;
  client: LlmClient;
}

export async function generateTestCases({
  runId,
  reqFile,
  client,
}: GenerateCasesOptions): Promise<TestCaseFile> {
  const req = await loadRequirement(reqFile);
  const manifest = await loadManifest();
  const example = await readFile(
    join(config.promptsDir, "examples", "testcase.example.json"),
    "utf8",
  );
  const prompt = await loadPrompt("testcase", TESTCASE_PROMPT_VERSION, {
    module: req.module,
    requirement: req.text,
    requirement_ids: req.ids.join(", "),
    fixtures: JSON.stringify(manifest.fixtures, null, 2),
    schema: JSON.stringify(toJsonSchema(TestCase, "TestCase"), null, 2),
    example,
  });

  const schema = testCaseListSchema(
    req.module,
    req.ids,
    manifest.fixtures.map((f) => f.name),
  );
  const { data, attempts } = await completeValidated(client, schema, {
    task: `testcase_${req.module}`,
    promptVersion: prompt.version,
    messages: prompt.messages,
  });

  const file: TestCaseFile = {
    module: req.module,
    requirement_file: relative(config.root, reqFile),
    prompt_version: prompt.version,
    model: client.model,
    attempts,
    generated_at: new Date().toISOString(),
    test_cases: data.test_cases,
  };
  await writeJson(join(paths.testcases(runId), `${req.module}.json`), file);
  return file;
}
