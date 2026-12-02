import type { AnalysisRecord } from "../analyzer/failure.js";
import type { Evidence } from "../analyzer/evidence.js";

const fence = (lang: string, body: string) => `\`\`\`${lang}\n${body.trimEnd()}\n\`\`\``;

export function renderBugReport(evidence: Evidence, record: AnalysisRecord): string {
  const { analysis } = record;
  const tc = evidence.testcase;
  const failed = evidence.assertions.filter((a) => !a.passed);
  const lines = [
    `# ${analysis.bug_report.title}`,
    "",
    "| Field | Value |",
    "| --- | --- |",
    `| Test | ${evidence.test_id}${tc ? ` — ${tc.title}` : ""} |`,
    `| Requirement | ${tc?.requirement_id ?? "n/a"} |`,
    `| Suite | ${evidence.suite} |`,
    `| Editly ref | ${evidence.editly_ref}${evidence.run ? ` (${evidence.run.editly_commit.slice(0, 10)})` : ""} |`,
    `| Category | ${analysis.category} |`,
    `| Confidence | ${analysis.confidence.toFixed(2)} |`,
    `| Analyzer | ${record.model}, ${record.prompt_version}, ${record.attempts} attempt(s) |`,
    "",
    "## Steps to reproduce",
    "",
    ...analysis.bug_report.steps.map((s, i) => `${i + 1}. ${s}`),
    "",
    "## Expected",
    "",
    analysis.bug_report.expected,
    "",
    "## Actual",
    "",
    analysis.bug_report.actual,
    "",
    "## Evidence",
    "",
    ...analysis.evidence.map((e) => `- ${e}`),
    "",
  ];

  if (failed.length) {
    lines.push(
      "### Failed assertions",
      "",
      "| Layer | Name | Expected | Actual |",
      "| --- | --- | --- | --- |",
      ...failed.map(
        (a) =>
          `| ${a.layer} | ${a.name} | \`${JSON.stringify(a.expected)}\` | \`${JSON.stringify(a.actual)}\`${a.message ? ` ${a.message}` : ""} |`,
      ),
      "",
    );
  }
  if (evidence.run) {
    lines.push(
      "### Run",
      "",
      `exit_code=${evidence.run.exit_code}, timed_out=${evidence.run.timed_out}, duration_ms=${evidence.run.duration_ms}`,
      "",
    );
    if (evidence.run.stderr.trim()) lines.push(fence("text", evidence.run.stderr.slice(-1500)), "");
  }
  if (evidence.spec) lines.push("### Edit spec", "", fence("json5", evidence.spec), "");
  return `${lines.join("\n")}\n`;
}
