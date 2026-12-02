import type { ChatMessage } from "../schemas/index.js";

export interface CompletionRequest {
  task: string;
  promptVersion: string;
  messages: ChatMessage[];
  jsonSchema?: Record<string, unknown>;
}

export interface CompletionResponse {
  content: string;
  model: string;
  tokens: { prompt: number; completion: number; total: number };
  latencyMs: number;
  params: Record<string, unknown>;
}

export interface LlmProviderClient {
  readonly provider: string;
  readonly model: string;
  complete(req: CompletionRequest): Promise<CompletionResponse>;
}

export class LlmHttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
