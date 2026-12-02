import { z } from "zod";

export const FailureCategory = z.enum([
  "configuration_error",
  "media_input_error",
  "rendering_defect",
  "audio_defect",
  "test_script_defect",
  "environment_error",
  "unknown",
]);
export type FailureCategory = z.infer<typeof FailureCategory>;

export const FailureAnalysis = z.object({
  category: FailureCategory,
  confidence: z.number().min(0).max(1),
  evidence: z.array(z.string()).min(1),
  bug_report: z.object({
    title: z.string().min(5),
    steps: z.array(z.string()).min(1),
    expected: z.string(),
    actual: z.string(),
  }),
});
export type FailureAnalysis = z.infer<typeof FailureAnalysis>;

export const GroundTruthEntry = z.object({
  id: z.string(),
  kind: z.enum(["mutation", "injected"]),
  editly_ref: z.string().optional(),
  fault: z.string().optional(),
  category: FailureCategory,
  description: z.string(),
  location: z.string().optional(),
  required: z.boolean().default(true),
});
export type GroundTruthEntry = z.infer<typeof GroundTruthEntry>;

export const GroundTruth = z.array(GroundTruthEntry);
export type GroundTruth = z.infer<typeof GroundTruth>;
