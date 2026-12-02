import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  completeValidated,
  extractJson,
  LlmValidationError,
  toJsonSchema,
  type LlmProviderClient,
} from "../../src/llm/client.js";
import { loadPrompt } from "../../src/llm/prompts.js";
import { LlmLogEntry } from "../../src/schemas/index.js";

function fakeProvider(responses: string[]): LlmProviderClient & { calls: number } {
  const provider = {
    provider: "fake",
    model: "fake-1",
    calls: 0,
    async complete() {
      const content = responses[Math.min(provider.calls, responses.length - 1)]!;
      provider.calls++;
      return {
        content,
        model: "fake-1",
        tokens: { prompt: 10, completion: 5, total: 15 },
        latencyMs: 3,
        params: { temperature: 0 },
      };
    },
  };
  return provider;
}

async function clientWith(responses: string[]) {
  process.env.RUNS_DIR = await mkdtemp(join(tmpdir(), "qc-runs-"));
  vi.resetModules();
  const { paths } = await import("../../src/config.js");
  const { createLlmClient } = await import("../../src/llm/client.js");
  const provider = fakeProvider(responses);
  return { client: createLlmClient("t1", provider), provider, logFile: paths.llmLog("t1") };
}

const Schema = z.object({ answer: z.number().int() });
const messages = [{ role: "user" as const, content: "q" }];

describe("LLM client", () => {
  it("extracts JSON from fenced or noisy output", () => {
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJson('Sure! {"a":[1,2]} hope this helps')).toEqual({ a: [1, 2] });
    expect(() => extractJson("no json here")).toThrow();
  });

  it("builds an inline JSON schema", () => {
    const schema = toJsonSchema(Schema, "Answer");
    expect(schema).toMatchObject({
      type: "object",
      properties: { answer: { type: "integer" } },
      required: ["answer"],
    });
  });

  it("repairs invalid output and logs every attempt", async () => {
    const { client, provider } = await clientWith([
      '{"answer": "x"}',
      "not json",
      '{"answer": 42}',
    ]);
    const logged: unknown[] = [];
    const spy = { ...client, log: async (e: unknown) => void logged.push(e) };
    const result = await completeValidated(spy, Schema, {
      task: "t",
      promptVersion: "p.v1",
      messages,
    });
    expect(result).toMatchObject({ data: { answer: 42 }, attempts: 3 });
    expect(provider.calls).toBe(3);
    expect(logged.map((l) => (l as { valid: boolean }).valid)).toEqual([false, false, true]);
    expect((logged[0] as { error: string }).error).toMatch(/answer/);
  });

  it("gives up after two repairs", async () => {
    const { client, provider } = await clientWith(['{"answer": 1.5}']);
    await expect(
      completeValidated(client, Schema, { task: "t", promptVersion: "p.v1", messages }),
    ).rejects.toBeInstanceOf(LlmValidationError);
    expect(provider.calls).toBe(3);
  });

  it("feeds the Zod error back to the model", async () => {
    const { client } = await clientWith(['{"answer": "x"}', '{"answer": 1}']);
    const seen: string[][] = [];
    const wrapped = {
      ...client,
      complete: async (req: Parameters<typeof client.complete>[0]) => {
        seen.push(req.messages.map((m) => m.role));
        return client.complete(req);
      },
    };
    await completeValidated(wrapped, Schema, { task: "t", promptVersion: "p.v1", messages });
    expect(seen[1]).toEqual(["user", "assistant", "user"]);
  });

  it("writes llm.jsonl entries that match LlmLogEntry", async () => {
    const { client, logFile } = await clientWith(['{"answer": 7}']);
    await completeValidated(client, Schema, { task: "t", promptVersion: "p.v1", messages });
    const lines = (await readFile(logFile, "utf8")).trim().split("\n");
    expect(lines).toHaveLength(1);
    const entry = LlmLogEntry.parse(JSON.parse(lines[0]!));
    expect(entry).toMatchObject({
      run_id: "t1",
      task: "t",
      prompt_version: "p.v1",
      model: "fake-1",
      valid: true,
      attempt: 1,
    });
    expect(entry.tokens.total).toBe(15);
  });
});

describe("prompts", () => {
  it.each(["testcase", "script", "failure"])(
    "%s.v1 has system and user parts with filled placeholders",
    async (name) => {
      const prompt = await loadPrompt(name, "v1", {
        module: "M1",
        requirement: "R",
        requirement_ids: "REQ-X-001",
        fixtures: "[]",
        schema: "{}",
        example: "{}",
        test_id: "TC-M1-01",
        testcase: "{}",
        spec_path: "runs/r/specs/TC-M1-01.json5",
        spec: "{}",
        api: "fn()",
        import_runner: "../../../src/runner/index.js",
        import_validators: "../../../src/validators/index.js",
        categories: "a, b",
        evidence: "{}",
      });
      expect(prompt.version).toBe(`${name}.v1`);
      expect(prompt.messages.map((m) => m.role)).toEqual(["system", "user"]);
      for (const m of prompt.messages) expect(m.content).not.toMatch(/\{\{\w+\}\}/);
    },
  );
});

describe("LLM retries", () => {
  it("does not retry a request that timed out", async () => {
    const { createLlmClient } = await import("../../src/llm/client.js");
    let calls = 0;
    const provider: LlmProviderClient = {
      provider: "fake",
      model: "fake-1",
      async complete() {
        calls++;
        throw new DOMException("The operation was aborted due to timeout", "TimeoutError");
      },
    };
    const client = createLlmClient("t2", provider);
    await expect(client.complete({ task: "t", promptVersion: "p", messages })).rejects.toThrow(
      /timeout/,
    );
    expect(calls).toBe(1);
  });
});
