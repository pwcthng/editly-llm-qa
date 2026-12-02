import { z } from "zod";

export const ChatMessage = z.object({
  role: z.enum(["system", "user", "assistant"]),
  content: z.string(),
});
export type ChatMessage = z.infer<typeof ChatMessage>;

export const LlmLogEntry = z.object({
  id: z.string(),
  run_id: z.string(),
  task: z.string(),
  prompt_version: z.string(),
  provider: z.string(),
  model: z.string(),
  params: z.record(z.string(), z.unknown()),
  prompt: z.array(ChatMessage),
  response: z.string(),
  latency_ms: z.number().nonnegative(),
  tokens: z.object({
    prompt: z.number().int().nonnegative(),
    completion: z.number().int().nonnegative(),
    total: z.number().int().nonnegative(),
  }),
  valid: z.boolean(),
  attempt: z.number().int().positive(),
  error: z.string().optional(),
  timestamp: z.string(),
});
export type LlmLogEntry = z.infer<typeof LlmLogEntry>;
