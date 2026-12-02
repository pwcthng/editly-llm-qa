import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { config } from "../src/config.js";
import { loadManifest } from "../src/fixtures.js";

export default async function setup(): Promise<void> {
  const manifest = await loadManifest();
  const missing = manifest.fixtures.some((f) => !existsSync(join(config.fixturesDir, f.path)));
  if (missing) {
    execFileSync("bash", [join(config.root, "scripts", "gen-fixtures.sh")], { stdio: "inherit" });
  }
}
