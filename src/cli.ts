#!/usr/bin/env node
import { existsSync } from "node:fs";
import { copyFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { Command, Option } from "commander";
import { gatherEvidence } from "./analyzer/evidence.js";
import { AnalysisRecord, analyzeFailure, saveAnalysis } from "./analyzer/failure.js";
import { reviewCommand } from "./commands/review.js";
import { smokeCommand } from "./commands/smoke.js";
import { config, FAULTS, paths, type Fault } from "./config.js";
import { loadAcceptedTestCases } from "./generator/load.js";
import { generateScript } from "./generator/script.js";
import { generateTestCases } from "./generator/testcase.js";
import { createLlmClient } from "./llm/client.js";
import {
  aggregate,
  computeRunMetrics,
  expectedCategory,
  listRuns,
  loadExecs,
  loadGroundTruth,
} from "./metrics/compute.js";
import { renderBugReport } from "./report/bugreport.js";
import { writeCsv } from "./report/csv.js";
import { renderHtml, type FailureRow } from "./report/html.js";
import { runSuite, type Suite } from "./runner/suite.js";
import { AssertionResult } from "./schemas/index.js";
import { writeSpec } from "./spec/builder.js";
import { listFiles, readJson, readJsonIfExists, writeJson, writeText } from "./util.js";
import { z } from "zod";

const program = new Command()
  .name("editly-llm-qa")
  .description("AI-assisted QA pipeline for Editly")
  .showHelpAfterError();

const runOption = () => new Option("--run <id>", "run id, e.g. r01").makeOptionMandatory();
const rel = (p: string) => relative(config.root, p);

program
  .command("gen-cases")
  .description("Generate test cases from requirement files with the LLM")
  .requiredOption("--req <files...>", "requirement markdown file(s)")
  .addOption(runOption())
  .action(async (opts: { req: string[]; run: string }) => {
    const client = createLlmClient(opts.run);
    for (const req of opts.req) {
      try {
        const file = await generateTestCases({ runId: opts.run, reqFile: resolve(req), client });
        console.log(
          `${file.module}: ${file.test_cases.length} test cases (${file.attempts} attempt(s))`,
        );
      } catch (err) {
        console.error(`${req}: ${(err as Error).message}`);
        process.exitCode = 1;
      }
    }
  });

program
  .command("review")
  .description("Label generated test cases as valid, minor_fix or rejected")
  .addOption(runOption())
  .option(
    "--set <items...>",
    "non-interactive labels, e.g. TC-M1-01=valid TC-M1-02=rejected:wrong duration",
  )
  .option("--all", "review already-labelled test cases again")
  .action(async (opts: { run: string; set?: string[]; all?: boolean }) => {
    const review = await reviewCommand(opts.run, opts);
    const counts = Object.values(review).reduce<Record<string, number>>((acc, r) => {
      acc[r.label] = (acc[r.label] ?? 0) + 1;
      return acc;
    }, {});
    console.log(`review.json: ${JSON.stringify(counts)}`);
  });

program
  .command("build-specs")
  .description("Convert accepted test cases into Editly JSON5 specs (deterministic)")
  .addOption(runOption())
  .action(async (opts: { run: string }) => {
    const cases = await loadAcceptedTestCases(opts.run);
    for (const tc of cases) {
      const { specPath } = await writeSpec(
        tc,
        paths.specs(opts.run),
        join(paths.run(opts.run), "out"),
      );
      console.log(rel(specPath));
    }
    console.log(`${cases.length} specs written`);
  });

program
  .command("gen-scripts")
  .description("Generate Vitest scripts for accepted test cases with the LLM")
  .addOption(runOption())
  .option("--only <ids...>", "only these test ids")
  .option("--force", "regenerate scripts that already exist")
  .action(async (opts: { run: string; only?: string[]; force?: boolean }) => {
    const client = createLlmClient(opts.run);
    const cases = (await loadAcceptedTestCases(opts.run)).filter(
      (tc) => !opts.only || opts.only.includes(tc.test_id),
    );
    let failed = 0;
    for (const tc of cases) {
      const target = join(paths.generatedTests(opts.run), `${tc.test_id}.test.ts`);
      if (existsSync(target) && !opts.force) {
        console.log(`skip ${tc.test_id} (exists)`);
        continue;
      }
      try {
        const { testPath, attempts } = await generateScript({ runId: opts.run, tc, client });
        console.log(`${rel(testPath)} (${attempts} attempt(s))`);
      } catch (err) {
        failed++;
        console.error(`${tc.test_id}: ${(err as Error).message}`);
      }
    }
    if (failed) process.exitCode = 1;
  });

program
  .command("test")
  .description("Run a test suite against the current Editly submodule checkout")
  .addOption(
    new Option("--suite <suite>", "test suite")
      .choices(["baseline", "generated"])
      .makeOptionMandatory(),
  )
  .addOption(runOption())
  .option("--editly-ref <ref>", "Editly ref label: main or a mutation branch (mut-01...)", "main")
  .addOption(new Option("--fault <fault>", "inject an environment/test fault").choices(FAULTS))
  .option("--allow-ref-mismatch", "do not check the submodule branch")
  .action(
    async (opts: {
      suite: Suite;
      run: string;
      editlyRef: string;
      fault?: Fault;
      allowRefMismatch?: boolean;
    }) => {
      const { summary, execDir } = await runSuite({
        suite: opts.suite,
        runId: opts.run,
        editlyRef: opts.editlyRef,
        fault: opts.fault,
        allowRefMismatch: opts.allowRefMismatch,
      });
      const count = (s: string) => summary.tests.filter((t) => t.status === s).length;
      console.log(
        `\n${rel(execDir)}: ${count("passed")} passed, ${count("failed")} failed, ${count("error")} error, ${count("skipped")} skipped`,
      );
    },
  );

program
  .command("analyze")
  .description("Gather evidence for failed tests and classify them with the LLM")
  .addOption(runOption())
  .option("--exec <names...>", "only these exec dirs, e.g. generated-mut-06-clip-order")
  .option("--force", "re-analyze failures that already have an analysis")
  .action(async (opts: { run: string; exec?: string[]; force?: boolean }) => {
    const client = createLlmClient(opts.run);
    const execs = (await loadExecs(opts.run)).filter(
      (e) => !opts.exec || opts.exec.includes(e.name),
    );
    for (const { name, dir, summary } of execs) {
      const failures = summary.tests.filter((t) => t.status === "failed" || t.status === "error");
      for (const entry of failures) {
        const analysisFile = join(dir, "analysis", `${entry.test_id}.json`);
        if (existsSync(analysisFile) && !opts.force) continue;
        const evidence = await gatherEvidence(opts.run, dir, summary, entry);
        try {
          const record = await analyzeFailure(client, evidence);
          await saveAnalysis(dir, evidence, record);
          const bug = join(dir, "bugs", `${entry.test_id}.md`);
          await writeText(bug, renderBugReport(evidence, record));
          console.log(
            `${name}/${entry.test_id}: ${record.analysis.category} (${record.analysis.confidence.toFixed(2)}) -> ${rel(bug)}`,
          );
        } catch (err) {
          await writeJson(join(dir, "evidence", `${entry.test_id}.json`), evidence);
          console.error(`${name}/${entry.test_id}: ${(err as Error).message}`);
          process.exitCode = 1;
        }
      }
    }
  });

program
  .command("metrics")
  .description("Compute metrics for every run and write runs/summary.csv")
  .option("--runs <ids...>", "only these runs")
  .action(async (opts: { runs?: string[] }) => {
    const runs = opts.runs ?? (await listRuns());
    const rows = await Promise.all(runs.map((r) => computeRunMetrics(r)));
    const summary = aggregate(rows);
    await writeCsv(join(config.runsDir, "summary.csv"), summary);
    await writeJson(join(config.runsDir, "summary.json"), rows);
    console.table(summary);
    console.log(`wrote ${rel(join(config.runsDir, "summary.csv"))}`);
  });

program
  .command("report")
  .description("Export assertions and failure analyses as CSV or HTML")
  .addOption(
    new Option("--format <format>", "output format").choices(["csv", "html"]).default("csv"),
  )
  .option("--runs <ids...>", "only these runs")
  .action(async (opts: { format: "csv" | "html"; runs?: string[] }) => {
    const runs = opts.runs ?? (await listRuns());
    const groundTruth = await loadGroundTruth();
    const assertions: Record<string, unknown>[] = [];
    const failures: FailureRow[] = [];
    for (const runId of runs) {
      for (const { name, dir, summary } of await loadExecs(runId)) {
        for (const f of await listFiles(join(dir, "assertions"), /\.json$/)) {
          for (const a of await readJson(join(dir, "assertions", f), z.array(AssertionResult)))
            assertions.push({ run_id: runId, exec: name, ...a });
        }
        const truth = expectedCategory(groundTruth, summary);
        for (const f of await listFiles(join(dir, "analysis"), /\.json$/)) {
          const record = await readJson(join(dir, "analysis", f), AnalysisRecord);
          failures.push({
            run_id: runId,
            exec: name,
            test_id: record.test_id,
            category: record.analysis.category,
            expected_category: truth?.category ?? "",
            confidence: record.analysis.confidence,
            title: record.analysis.bug_report.title,
          });
        }
      }
    }
    const outDir = join(config.runsDir, "report");
    const summaryCsv = join(config.runsDir, "summary.csv");
    if (opts.format === "csv") {
      await writeCsv(join(outDir, "assertions.csv"), assertions);
      await writeCsv(
        join(outDir, "failures.csv"),
        failures as unknown as Record<string, unknown>[],
      );
      if (existsSync(summaryCsv)) await copyFile(summaryCsv, join(outDir, "summary.csv"));
      console.log(`wrote ${rel(outDir)}/{assertions,failures,summary}.csv`);
    } else {
      const summary =
        (await readJsonIfExists(join(config.runsDir, "summary.json"), z.array(z.any()))) ?? [];
      const file = join(outDir, "index.html");
      await writeText(file, renderHtml(aggregate(summary), failures));
      console.log(`wrote ${rel(file)}`);
    }
  });

program
  .command("smoke")
  .description("Render one small spec with Editly and validate it (environment check)")
  .action(async () => {
    if (!(await smokeCommand())) process.exitCode = 1;
  });

program.parseAsync().catch((err: Error) => {
  console.error(err.message);
  process.exit(1);
});
