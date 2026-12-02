import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { z } from "zod";
import { config, paths } from "../config.js";
import { completeValidated, type LlmClient } from "../llm/client.js";
import { loadPrompt } from "../llm/prompts.js";
import type { TestCase } from "../schemas/index.js";
import { readJsonIfExists, writeJson, writeText } from "../util.js";
import { typecheck } from "./typecheck.js";

const SCRIPT_PROMPT_VERSION = "v1";

const API_FILES = [
  "src/runner/editly.ts",
  "src/validators/exit.ts",
  "src/validators/meta.ts",
  "src/validators/frame.ts",
  "src/validators/audio.ts",
  "src/validators/decode.ts",
  "src/validators/assert.ts",
];

const GeneratedScript = z.object({
  code: z.string().min(50),
});

export const ScriptIndex = z.record(
  z.string(),
  z.object({
    test_id: z.string(),
    path: z.string(),
    original: z.string(),
    prompt_version: z.string(),
    model: z.string(),
    attempts: z.number().int(),
    generated_at: z.string(),
  }),
);
export type ScriptIndex = z.infer<typeof ScriptIndex>;

async function validatorApi(): Promise<string> {
  const sections = await Promise.all(
    API_FILES.map(async (file) => {
      const src = await readFile(join(config.root, file), "utf8");
      const decls = [
        ...src.matchAll(/^export (?:interface|type) \w+[^{=]*(?:=[^;]+;|\{[\s\S]*?^\})/gm),
        ...src.matchAll(/^export (?:async )?function \w+[\s\S]*?\) ?(?::[^\n]*)? \{$/gm),
      ].map((m) => m[0].replace(/\s*\{$/, "").trim());
      return decls.length ? `// ${file}\n${decls.join("\n\n")}` : "";
    }),
  );
  return sections.filter(Boolean).join("\n\n");
}

function scriptSchema(testId: string, testPath: string) {
  return GeneratedScript.superRefine((value, ctx) => {
    if (!value.code.includes(testId))
      ctx.addIssue({
        code: "custom",
        path: ["code"],
        message: `code must name the test "${testId} ..."`,
      });
    if (!value.code.includes("assertAll"))
      ctx.addIssue({
        code: "custom",
        path: ["code"],
        message: "code must call assertAll(results)",
      });
    for (const message of typecheck(testPath, stripFences(value.code)))
      ctx.addIssue({ code: "custom", path: ["code"], message });
  });
}

function stripFences(code: string): string {
  const fenced = code.match(/```(?:ts|typescript)?\s*([\s\S]*?)```/);
  return `${(fenced ? fenced[1]! : code).trim()}\n`;
}

interface GenerateScriptOptions {
  runId: string;
  tc: TestCase;
  client: LlmClient;
}

export async function generateScript({ runId, tc, client }: GenerateScriptOptions) {
  const specPath = join(paths.specs(runId), `${tc.test_id}.json5`);
  if (!existsSync(specPath)) throw new Error(`Spec not found: ${specPath}. Run build-specs first.`);

  const outDir = paths.generatedTests(runId);
  const importBase = relative(outDir, join(config.root, "src")).split("\\").join("/");
  const prompt = await loadPrompt("script", SCRIPT_PROMPT_VERSION, {
    test_id: tc.test_id,
    testcase: JSON.stringify(tc, null, 2),
    spec_path: relative(config.root, specPath),
    spec: await readFile(specPath, "utf8"),
    api: await validatorApi(),
    import_runner: `${importBase}/runner/index.js`,
    import_validators: `${importBase}/validators/index.js`,
  });

  const testPath = join(outDir, `${tc.test_id}.test.ts`);
  const { data, attempts } = await completeValidated(client, scriptSchema(tc.test_id, testPath), {
    task: `script_${tc.test_id}`,
    promptVersion: prompt.version,
    messages: prompt.messages,
  });

  const code = stripFences(data.code);
  const originalPath = join(paths.scripts(runId), `${tc.test_id}.orig.ts`);
  await writeText(testPath, code);
  await writeText(originalPath, code);

  const indexFile = join(paths.scripts(runId), "index.json");
  const index = (await readJsonIfExists(indexFile, ScriptIndex)) ?? {};
  index[tc.test_id] = {
    test_id: tc.test_id,
    path: relative(config.root, testPath),
    original: relative(config.root, originalPath),
    prompt_version: prompt.version,
    model: client.model,
    attempts,
    generated_at: new Date().toISOString(),
  };
  await writeJson(indexFile, index);
  return { testPath, attempts };
}
