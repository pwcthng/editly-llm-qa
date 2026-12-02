import { createInterface } from "node:readline/promises";
import { paths } from "../config.js";
import { loadReview, loadTestCases } from "../generator/load.js";
import { ReviewLabel, type Review, type TestCase } from "../schemas/index.js";
import { moduleOf, writeJson } from "../util.js";

const SHORT: Record<string, ReviewLabel> = { v: "valid", m: "minor_fix", r: "rejected" };

function summarize(tc: TestCase): string {
  const clips = tc.input.clips
    .map(
      (c, i) =>
        `  clip ${i + 1}: ${c.duration ?? "auto"}s ${c.layers.map((l) => ("fixture" in l ? `${l.type}(${l.fixture})` : l.type === "fill-color" ? `fill(${l.color})` : l.type)).join(" + ")}`,
    )
    .join("\n");
  const e = tc.expected;
  return [
    `${tc.test_id} [${tc.type}] ${tc.requirement_id}`,
    `  ${tc.title}`,
    `  oracles: ${tc.oracles.join(", ")}  size: ${tc.input.width ?? "auto"}x${tc.input.height ?? "auto"} fps: ${tc.input.fps ?? "auto"} format: ${tc.input.outFormat}`,
    clips || "  (no clips)",
    `  expect: exit=${e.exit_code}${e.duration_seconds !== undefined ? ` duration=${e.duration_seconds}±${e.tolerance_seconds}` : ""}${e.width ? ` size=${e.width}x${e.height}` : ""}${e.fps ? ` fps=${e.fps}` : ""}${e.stderr_contains ? ` stderr~"${e.stderr_contains}"` : ""}`,
    ...e.frame_checks.map((f) => `    frame @${f.time}s ${f.region} = ${f.color} ±${f.tolerance}`),
    ...(e.audio ? [`    audio ${JSON.stringify(e.audio)}`] : []),
  ].join("\n");
}

function setEntry(review: Review, tc: TestCase, label: ReviewLabel, note: string): void {
  review[tc.test_id] = {
    test_id: tc.test_id,
    requirement_id: tc.requirement_id,
    module: moduleOf(tc.test_id),
    label,
    note,
  };
}

export async function reviewCommand(
  runId: string,
  opts: { set?: string[]; all?: boolean },
): Promise<Review> {
  const cases = await loadTestCases(runId);
  if (!cases.length) throw new Error(`No test cases in ${paths.testcases(runId)}`);
  const review = await loadReview(runId);
  const save = () => writeJson(paths.review(runId), review);

  if (opts.set?.length) {
    for (const item of opts.set) {
      const [id, rawLabel, ...noteParts] = item.split(/[=:]/);
      const tc = cases.find((c) => c.test_id === id);
      if (!tc) throw new Error(`Unknown test_id ${id}`);
      const label = ReviewLabel.parse(SHORT[rawLabel ?? ""] ?? rawLabel);
      setEntry(review, tc, label, noteParts.join(":"));
    }
    await save();
    return review;
  }

  const pending = opts.all ? cases : cases.filter((c) => !review[c.test_id]);
  if (!pending.length) {
    console.log("All test cases already reviewed. Use --all to review again.");
    return review;
  }

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    for (const [i, tc] of pending.entries()) {
      console.log(`\n(${i + 1}/${pending.length})\n${summarize(tc)}`);
      let label: ReviewLabel | undefined;
      while (!label) {
        const answer = (
          await rl.question("label [v]alid / [m]inor_fix / [r]ejected / [s]kip / [q]uit: ")
        )
          .trim()
          .toLowerCase();
        if (answer === "q") return review;
        if (answer === "s") break;
        label = SHORT[answer] ?? ReviewLabel.safeParse(answer).data;
      }
      if (!label) continue;
      const note = label === "valid" ? "" : (await rl.question("note: ")).trim();
      setEntry(review, tc, label, note);
      await save();
    }
  } finally {
    rl.close();
  }
  return review;
}
