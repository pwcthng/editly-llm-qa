import { randomUUID } from "node:crypto";
import type { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";
import { config, paths } from "../config.js";
import type { LlmLogEntry } from "../schemas/index.js";
import { appendText } from "../util.js";
import { OllamaClient } from "./ollama.js";
import { OpenAICompatibleClient } from "./openai-compatible.js";
import {
  LlmHttpError,
  type CompletionRequest,
  type CompletionResponse,
  type LlmProviderClient,
} from "./types.js";

export * from "./types.js";

export interface LlmClient {
  complete(req: CompletionRequest): Promise<CompletionResponse>;
  log(entry: Omit<LlmLogEntry, "id" | "run_id" | "timestamp">): Promise<void>;
  readonly provider: string;
  readonly model: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function createProvider(): LlmProviderClient {
  const { llm } = config;
  return llm.provider === "openai" ? new OpenAICompatibleClient(llm) : new OllamaClient(llm);
}

export function createLlmClient(
  runId: string,
  provider: LlmProviderClient = createProvider(),
  retries = 3,
): LlmClient {
  const logFile = paths.llmLog(runId);

  const log: LlmClient["log"] = async (entry) => {
    const full: LlmLogEntry = {
      id: randomUUID(),
      run_id: runId,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    await appendText(logFile, `${JSON.stringify(full)}\n`);
  };

  const complete: LlmClient["complete"] = async (req) => {
    let lastError: unknown;
    for (let i = 0; i <= retries; i++) {
      try {
        return await provider.complete(req);
      } catch (err) {
        lastError = err;
        const timedOut = (err as Error).name === "TimeoutError";
        const retriable =
          !timedOut && (!(err instanceof LlmHttpError) || err.status >= 500 || err.status === 429);
        if (!retriable || i === retries) break;
        await sleep(1000 * 2 ** i);
      }
    }
    throw lastError;
  };

  return { complete, log, provider: provider.provider, model: provider.model };
}

export function toJsonSchema(schema: z.ZodTypeAny, name: string): Record<string, unknown> {
  const json = zodToJsonSchema(schema, { name, $refStrategy: "none", target: "jsonSchema7" }) as {
    definitions?: Record<string, Record<string, unknown>>;
  };
  return json.definitions?.[name] ?? (json as Record<string, unknown>);
}

export function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1]!.trim() : trimmed;
  try {
    return JSON.parse(body);
  } catch {
    const start = body.search(/[[{]/);
    const end = Math.max(body.lastIndexOf("}"), body.lastIndexOf("]"));
    if (start >= 0 && end > start) return JSON.parse(body.slice(start, end + 1));
    throw new Error("Response is not valid JSON");
  }
}

function formatZodError(error: z.ZodError): string {
  return error.issues
    .map((issue) => `- ${issue.path.length ? issue.path.join(".") : "(root)"}: ${issue.message}`)
    .join("\n");
}

interface ValidatedResult<T> {
  data: T;
  attempts: number;
  raw: string;
}

export class LlmValidationError extends Error {
  constructor(
    message: string,
    readonly attempts: number,
    readonly raw: string,
  ) {
    super(message);
  }
}

export async function completeValidated<T extends z.ZodTypeAny>(
  client: LlmClient,
  schema: T,
  req: Omit<CompletionRequest, "jsonSchema">,
  maxRepairs = 2,
): Promise<ValidatedResult<z.infer<T>>> {
  const jsonSchema = toJsonSchema(schema, req.task);
  const messages = [...req.messages];
  let lastError = "";
  let raw = "";

  for (let attempt = 1; attempt <= maxRepairs + 1; attempt++) {
    const res = await client.complete({ ...req, messages, jsonSchema });
    raw = res.content;
    let error: string | undefined;
    let data: z.infer<T> | undefined;
    try {
      const parsed = schema.safeParse(extractJson(raw));
      if (parsed.success) data = parsed.data;
      else error = formatZodError(parsed.error);
    } catch (err) {
      error = (err as Error).message;
    }

    await client.log({
      task: req.task,
      prompt_version: req.promptVersion,
      provider: client.provider,
      model: res.model,
      params: res.params,
      prompt: messages,
      response: raw,
      latency_ms: res.latencyMs,
      tokens: res.tokens,
      valid: error === undefined,
      attempt,
      error,
    });

    if (error === undefined) return { data: data as z.infer<T>, attempts: attempt, raw };

    lastError = error;
    messages.push(
      { role: "assistant", content: raw },
      {
        role: "user",
        content: `Your previous output failed schema validation:\n${error}\n\nReturn the complete corrected JSON only, with no explanation.`,
      },
    );
  }

  throw new LlmValidationError(
    `LLM output for ${req.task} invalid after ${maxRepairs + 1} attempts:\n${lastError}`,
    maxRepairs + 1,
    raw,
  );
}
