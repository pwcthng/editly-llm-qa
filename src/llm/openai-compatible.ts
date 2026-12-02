import type { config } from "../config.js";
import {
  LlmHttpError,
  type CompletionRequest,
  type CompletionResponse,
  type LlmProviderClient,
} from "./types.js";

type LlmConfig = typeof config.llm;

interface ChatCompletionResponse {
  model?: string;
  choices?: { message?: { content?: string | null } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
}

export class OpenAICompatibleClient implements LlmProviderClient {
  readonly provider = "openai";
  readonly model: string;

  constructor(private readonly cfg: LlmConfig) {
    this.model = cfg.model;
  }

  async complete(req: CompletionRequest): Promise<CompletionResponse> {
    const params: Record<string, unknown> = {
      temperature: this.cfg.temperature,
      seed: this.cfg.seed,
      max_tokens: this.cfg.maxTokens,
    };
    if (this.cfg.jsonMode === "schema" && req.jsonSchema) {
      params.response_format = {
        type: "json_schema",
        json_schema: {
          name: req.task.replace(/[^\w-]/g, "_"),
          schema: req.jsonSchema,
          strict: false,
        },
      };
    } else if (this.cfg.jsonMode !== "off") {
      params.response_format = { type: "json_object" };
    }

    const base = this.cfg.baseUrl.replace(/\/+$/, "");
    const url = base.endsWith("/v1") ? `${base}/chat/completions` : `${base}/v1/chat/completions`;
    const started = performance.now();
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(this.cfg.apiKey ? { authorization: `Bearer ${this.cfg.apiKey}` } : {}),
      },
      body: JSON.stringify({ model: this.model, messages: req.messages, ...params }),
      signal: AbortSignal.timeout(this.cfg.timeoutMs),
    });
    if (!res.ok) {
      throw new LlmHttpError(`OpenAI-compatible ${res.status}: ${await res.text()}`, res.status);
    }
    const body = (await res.json()) as ChatCompletionResponse;
    const prompt = body.usage?.prompt_tokens ?? 0;
    const completion = body.usage?.completion_tokens ?? 0;

    return {
      content: body.choices?.[0]?.message?.content ?? "",
      model: body.model ?? this.model,
      tokens: { prompt, completion, total: body.usage?.total_tokens ?? prompt + completion },
      latencyMs: Math.round(performance.now() - started),
      params: {
        ...params,
        response_format: (params.response_format as { type?: string })?.type ?? "off",
      },
    };
  }
}
