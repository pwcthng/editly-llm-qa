import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { config } from "../config.js";
import type { ChatMessage } from "../schemas/index.js";
import { fillTemplate } from "../util.js";

interface LoadedPrompt {
  version: string;
  messages: ChatMessage[];
}

export async function loadPrompt(
  name: string,
  version: string,
  values: Record<string, string>,
): Promise<LoadedPrompt> {
  const file = join(config.promptsDir, `${name}.${version}.md`);
  const text = await readFile(file, "utf8");
  const [system, user] = text.split(/^---\s*user\s*---\s*$/m);
  if (user === undefined) throw new Error(`Prompt ${file} must contain a '--- user ---' separator`);
  const strip = (s: string) => s.replace(/^---\s*system\s*---\s*$/m, "").trim();
  return {
    version: `${name}.${version}`,
    messages: [
      { role: "system", content: fillTemplate(strip(system!), values) },
      { role: "user", content: fillTemplate(user.trim(), values) },
    ],
  };
}
