import type { SummaryRow } from "../metrics/compute.js";

export interface FailureRow {
  run_id: string;
  exec: string;
  test_id: string;
  category: string;
  expected_category: string;
  confidence: number;
  title: string;
}

const esc = (v: unknown): string =>
  String(v ?? "").replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!,
  );

const fmt = (v: unknown): string =>
  typeof v === "number" && !Number.isInteger(v) ? v.toFixed(3) : esc(v);

function table(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "<p>No data.</p>";
  const cols = Object.keys(rows[0]!);
  return `<div class="scroll"><table><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${rows
    .map((r) => `<tr>${cols.map((c) => `<td>${fmt(r[c])}</td>`).join("")}</tr>`)
    .join("")}</tbody></table></div>`;
}

export function renderHtml(summary: SummaryRow[], failures: FailureRow[]): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>editly-llm-qa report</title>
<style>
  :root { --bg: #fff; --fg: #1b1b1f; --muted: #666; --line: #ddd; --bad: #b3261e; --good: #1e7b34; }
  @media (prefers-color-scheme: dark) { :root { --bg: #151518; --fg: #e8e8ea; --muted: #999; --line: #333; --bad: #f28b82; --good: #81c995; } }
  body { margin: 0; padding: 24px 16px; font: 14px/1.5 system-ui, sans-serif; background: var(--bg); color: var(--fg); }
  h1 { font-size: 20px; } h2 { font-size: 16px; margin-top: 32px; }
  .scroll { overflow-x: auto; }
  table { border-collapse: collapse; font-variant-numeric: tabular-nums; }
  th, td { border-bottom: 1px solid var(--line); padding: 4px 10px; text-align: left; white-space: nowrap; }
  th { color: var(--muted); font-weight: 600; }
  .ok { color: var(--good); } .bad { color: var(--bad); }
</style>
</head>
<body>
<h1>editly-llm-qa report</h1>
<p>Generated ${esc(new Date().toISOString())}</p>
<h2>Metrics per run</h2>
${table(summary)}
<h2>Failure analyses</h2>
${table(
  failures.map((f) => ({
    ...f,
    match: f.expected_category ? (f.category === f.expected_category ? "✓" : "✗") : "",
  })),
)}
</body>
</html>
`;
}
