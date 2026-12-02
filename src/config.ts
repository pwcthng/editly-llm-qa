import { config as loadEnv } from "dotenv";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

loadEnv({ quiet: true });

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const env = (key: string, fallback: string): string => process.env[key] || fallback;
const num = (key: string, fallback: number): number => {
  const value = Number(process.env[key]);
  return Number.isFinite(value) && process.env[key] !== "" ? value : fallback;
};
const fromRoot = (p: string): string => (isAbsolute(p) ? p : join(ROOT, p));
const hostUrl = (url: string): string =>
  process.env.QC_IN_DOCKER
    ? url.replace(/\/\/(localhost|127\.0\.0\.1)(?=[:/]|$)/, "//host.docker.internal")
    : url;

type LlmProvider = "ollama" | "openai";
type JsonMode = "schema" | "json" | "off";
export type Fault = "missing_fixture" | "wrong_assertion" | "missing_ffmpeg";

export const FAULTS: Fault[] = ["missing_fixture", "wrong_assertion", "missing_ffmpeg"];

export const config = {
  root: ROOT,
  runsDir: fromRoot(env("RUNS_DIR", "runs")),
  fixturesDir: fromRoot(env("FIXTURES_DIR", "fixtures")),
  promptsDir: join(ROOT, "prompts"),
  requirementsDir: join(ROOT, "requirements"),
  dataDir: join(ROOT, "data"),
  testsDir: join(ROOT, "tests"),
  editlyDir: fromRoot(env("EDITLY_DIR", "editly")),
  editlyCli: fromRoot(env("EDITLY_CLI", "editly/dist/cli.js")),
  editlyTimeoutMs: num("EDITLY_TIMEOUT_MS", 120_000),
  fontPath: fromRoot(env("FONT_PATH", "fixtures/fonts/DejaVuSans.ttf")),
  llm: {
    provider: env("LLM_PROVIDER", "ollama") as LlmProvider,
    baseUrl: hostUrl(env("LLM_BASE_URL", "http://localhost:11434")),
    model: env("LLM_MODEL", "qwen2.5-coder:14b"),
    apiKey: process.env.LLM_API_KEY ?? "",
    temperature: num("LLM_TEMPERATURE", 0),
    seed: num("LLM_SEED", 42),
    maxTokens: num("LLM_MAX_TOKENS", 8192),
    timeoutMs: num("LLM_TIMEOUT_MS", 300_000),
    jsonMode: env("LLM_JSON_MODE", "schema") as JsonMode,
  },
};

export function activeFault(): Fault | undefined {
  const fault = process.env.QC_FAULT;
  return fault && (FAULTS as string[]).includes(fault) ? (fault as Fault) : undefined;
}

export interface ExecContext {
  runId: string;
  suite: string;
  editlyRef: string;
  fault?: Fault;
}

export function execContext(): ExecContext {
  return {
    runId: env("QC_RUN_ID", "adhoc"),
    suite: env("QC_SUITE", "adhoc"),
    editlyRef: env("QC_EDITLY_REF", "main"),
    fault: activeFault(),
  };
}

export const paths = {
  run: (runId: string) => join(config.runsDir, runId),
  llmLog: (runId: string) => join(config.runsDir, runId, "llm.jsonl"),
  testcases: (runId: string) => join(config.runsDir, runId, "testcases"),
  review: (runId: string) => join(config.runsDir, runId, "review.json"),
  specs: (runId: string) => join(config.runsDir, runId, "specs"),
  scripts: (runId: string) => join(config.runsDir, runId, "scripts"),
  generatedTests: (runId: string) => join(config.testsDir, "generated", runId),
  cache: () => join(config.runsDir, ".cache"),
  execName: (ctx: ExecContext) =>
    [ctx.suite, ctx.editlyRef, ctx.fault]
      .filter(Boolean)
      .join("-")
      .replace(/[^\w.-]/g, "_"),
  exec: (ctx: ExecContext = execContext()) =>
    join(config.runsDir, ctx.runId, "exec", paths.execName(ctx)),
};
