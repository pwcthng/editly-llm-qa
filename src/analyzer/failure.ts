import { join } from "node:path";
import { z } from "zod";
import { completeValidated, type LlmClient } from "../llm/client.js";
import { loadPrompt } from "../llm/prompts.js";
import { FailureAnalysis, FailureCategory } from "../schemas/index.js";
import { writeJson } from "../util.js";
import { promptEvidence, type Evidence } from "./evidence.js";

const FAILURE_PROMPT_VERSION = "v1";

export const AnalysisRecord = z.object({
  test_id: z.string(),
  suite: z.string(),
  editly_ref: z.string(),
  fault: z.string().optional(),
  prompt_version: z.string(),
  model: z.string(),
  attempts: z.number().int(),
  analyzed_at: z.string(),
  analysis: FailureAnalysis,
});
export type AnalysisRecord = z.infer<typeof AnalysisRecord>;

export async function analyzeFailure(
  client: LlmClient,
  evidence: Evidence,
): Promise<AnalysisRecord> {
  const prompt = await loadPrompt("failure", FAILURE_PROMPT_VERSION, {
    categories: FailureCategory.options.join(", "),
    evidence: JSON.stringify(promptEvidence(evidence), null, 2),
  });
  const { data, attempts } = await completeValidated(client, FailureAnalysis, {
    task: `failure_${evidence.test_id}`,
    promptVersion: prompt.version,
    messages: prompt.messages,
  });
  return {
    test_id: evidence.test_id,
    suite: evidence.suite,
    editly_ref: evidence.editly_ref,
    ...(evidence.fault ? { fault: evidence.fault } : {}),
    prompt_version: prompt.version,
    model: client.model,
    attempts,
    analyzed_at: new Date().toISOString(),
    analysis: data,
  };
}

export async function saveAnalysis(
  execDir: string,
  evidence: Evidence,
  record: AnalysisRecord,
): Promise<void> {
  await writeJson(join(execDir, "evidence", `${evidence.test_id}.json`), evidence);
  await writeJson(join(execDir, "analysis", `${evidence.test_id}.json`), record);
}
