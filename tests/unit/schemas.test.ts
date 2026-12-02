import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { config } from "../../src/config.js";
import { loadBaselineCases } from "../../src/generator/load.js";
import { testCaseListSchema } from "../../src/generator/testcase.js";
import { toJsonSchema } from "../../src/llm/client.js";
import { FailureAnalysis, GroundTruth, TestCase, TestCaseList } from "../../src/schemas/index.js";

const example = async () =>
  JSON.parse(await readFile(join(config.promptsDir, "examples", "testcase.example.json"), "utf8"));

describe("TestCase schema", () => {
  it("accepts the prompt example and applies defaults", async () => {
    const tc = TestCase.parse(await example());
    expect(tc.expected.tolerance_seconds).toBe(0.1);
    expect(tc.expected.frame_checks[0]!.region).toBe("center");
    expect(tc.input.outFormat).toBe("mp4");
  });

  it("accepts every baseline case", async () => {
    const cases = await loadBaselineCases();
    expect(cases.length).toBeGreaterThanOrEqual(20);
    expect(new Set(cases.map((c) => c.test_id)).size).toBe(cases.length);
  });

  it.each([
    ["test_id", { test_id: "TC-M9-01" }],
    ["requirement_id", { requirement_id: "REQ-timeline-1" }],
    ["oracles", { oracles: [] }],
    ["type", { type: "smoke" }],
  ])("rejects an invalid %s", async (_field, patch) => {
    expect(TestCase.safeParse({ ...(await example()), ...patch }).success).toBe(false);
  });

  it("rejects bad colors and tolerances in frame checks", async () => {
    const tc = await example();
    tc.expected.frame_checks[0].color = "red";
    expect(TestCase.safeParse(tc).success).toBe(false);
    tc.expected.frame_checks[0].color = "#FF0000";
    tc.expected.frame_checks[0].tolerance = 300;
    expect(TestCase.safeParse(tc).success).toBe(false);
  });

  it("rejects unknown layer types", async () => {
    const tc = await example();
    tc.input.clips[0].layers[0] = { type: "hologram" };
    expect(TestCase.safeParse(tc).success).toBe(false);
  });
});

describe("generated test case list refinement", () => {
  const schema = testCaseListSchema("M3", ["REQ-LAYER-001"], ["red_2s.mp4"]);

  it("accepts a consistent list", async () => {
    expect(schema.safeParse({ test_cases: [await example()] }).success).toBe(true);
  });

  it("flags wrong module, duplicate ids, unknown requirements and fixtures", async () => {
    const a = await example();
    const b = { ...(await example()), requirement_id: "REQ-LAYER-009" };
    b.input = { ...b.input, clips: [{ layers: [{ type: "video", fixture: "nope.mp4" }] }] };
    const c = { ...(await example()), test_id: "TC-M1-01" };
    const result = schema.safeParse({ test_cases: [a, b, c] });
    expect(result.success).toBe(false);
    const messages = result.error!.issues.map((i) => i.message).join("\n");
    expect(messages).toMatch(/duplicate test_id/);
    expect(messages).toMatch(/unknown requirement/);
    expect(messages).toMatch(/unknown fixture "nope.mp4"/);
    expect(messages).toMatch(/must start with TC-M3-/);
  });

  it("allows unknown fixtures in negative tests", async () => {
    const tc = { ...(await example()), type: "negative" };
    tc.input = { ...tc.input, clips: [{ layers: [{ type: "video", fixture: "missing.mp4" }] }] };
    expect(schema.safeParse({ test_cases: [tc] }).success).toBe(true);
  });
});

describe("other schemas", () => {
  it("validates FailureAnalysis", () => {
    const ok = {
      category: "rendering_defect",
      confidence: 0.8,
      evidence: ["duration 5.0 s vs expected 3.0 s"],
      bug_report: {
        title: "Clips rendered in wrong order",
        steps: ["render spec"],
        expected: "red",
        actual: "blue",
      },
    };
    expect(FailureAnalysis.safeParse(ok).success).toBe(true);
    expect(FailureAnalysis.safeParse({ ...ok, category: "flaky" }).success).toBe(false);
    expect(FailureAnalysis.safeParse({ ...ok, confidence: 1.5 }).success).toBe(false);
    expect(FailureAnalysis.safeParse({ ...ok, evidence: [] }).success).toBe(false);
  });

  it("validates data/ground-truth.json", async () => {
    const gt = GroundTruth.parse(
      JSON.parse(await readFile(join(config.dataDir, "ground-truth.json"), "utf8")),
    );
    expect(gt.filter((g) => g.kind === "mutation" && g.required)).toHaveLength(4);
    expect(gt.filter((g) => g.kind === "injected")).toHaveLength(3);
  });
});

describe("JSON schemas sent to the LLM", () => {
  it.each([
    ["TestCaseList", TestCaseList],
    ["FailureAnalysis", FailureAnalysis],
  ])("%s uses only regex syntax Ollama can compile to a grammar", (name, schema) => {
    const patterns = [
      ...JSON.stringify(toJsonSchema(schema, name)).matchAll(/"pattern":"((?:[^"\\]|\\.)*)"/g),
    ].map((m) => m[1]!);
    for (const p of patterns) expect(p, p).not.toMatch(/\\\\[dDwWsSb]/);
  });
});
