import type { config } from "../config.js";
import {
  LlmHttpError,
  type CompletionRequest,
  type CompletionResponse,
  type LlmProviderClient,
} from "./types.js";

type LlmConfig = typeof config.llm;

interface OllamaChatResponse {
  model: string;
  message?: { content: string };
  prompt_eval_count?: number;
  eval_count?: number;
}

export class OllamaClient implements LlmProviderClient {
  readonly provider = "ollama";
  readonly model: string;

  constructor(private readonly cfg: LlmConfig) {
    this.model = cfg.model;
  }

  async complete(req: CompletionRequest): Promise<CompletionResponse> {
    const options = {
      temperature: this.cfg.temperature,
      seed: this.cfg.seed,
      num_predict: this.cfg.maxTokens,
      num_ctx: 16384,
    };
    const format =
      this.cfg.jsonMode === "off"
        ? undefined
        : this.cfg.jsonMode === "schema" && req.jsonSchema
          ? req.jsonSchema
          : "json";

    const started = performance.now();
    const res = await fetch(new URL("/api/chat", this.cfg.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model: this.model,
        messages: req.messages,
        stream: false,
        format,
        options,
      }),
      signal: AbortSignal.timeout(this.cfg.timeoutMs),
    });
    if (!res.ok) {
      throw new LlmHttpError(`Ollama ${res.status}: ${await res.text()}`, res.status);
    }
    const body = (await res.json()) as OllamaChatResponse;
    const prompt = body.prompt_eval_count ?? 0;
    const completion = body.eval_count ?? 0;

    return {
      content: body.message?.content ?? "",
      model: body.model ?? this.model,
      tokens: { prompt, completion, total: prompt + completion },
      latencyMs: Math.round(performance.now() - started),
      params: {
        ...options,
        format: format === undefined ? "off" : typeof format === "string" ? format : "schema",
      },
    };
  }
}
