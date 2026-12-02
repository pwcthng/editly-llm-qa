import { z } from "zod";

const Rate = z.number().min(0).max(1).nullable();

export const RunMetrics = z.object({
  run_id: z.string(),
  testcase_total: z.number().int(),
  testcase_valid: z.number().int(),
  testcase_minor_fix: z.number().int(),
  testcase_rejected: z.number().int(),
  testcase_validity: Rate,
  requirement_coverage: Rate,
  scripts_total: z.number().int(),
  executable_rate: Rate,
  manual_fix_rate: Rate,
  mutation_detection_rate_a: Rate,
  mutation_detection_rate_b: Rate,
  false_positive_rate_a: Rate,
  false_positive_rate_b: Rate,
  classification_accuracy: Rate,
  classified_failures: z.number().int(),
  llm_calls: z.number().int(),
  llm_tokens: z.number().int(),
  llm_latency_ms: z.number(),
  render_ms: z.number(),
});
export type RunMetrics = z.infer<typeof RunMetrics>;
