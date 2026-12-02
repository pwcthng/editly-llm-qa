import { join, resolve } from "node:path";
import ts from "typescript";
import { config } from "../config.js";

const MAX_DIAGNOSTICS = 10;

let options: ts.CompilerOptions | undefined;
let previous: ts.Program | undefined;

function compilerOptions(): ts.CompilerOptions {
  if (!options) {
    const file = join(config.root, "tsconfig.json");
    const { config: raw } = ts.readConfigFile(file, ts.sys.readFile);
    options = ts.parseJsonConfigFileContent(raw, ts.sys, config.root).options;
  }
  return options;
}

function format(diagnostic: ts.Diagnostic): string {
  const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n");
  if (!diagnostic.file || diagnostic.start === undefined) return `TS${diagnostic.code}: ${message}`;
  const { line, character } = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start);
  return `TS${diagnostic.code} line ${line + 1}:${character + 1}: ${message}`;
}

export function typecheck(filePath: string, code: string): string[] {
  const target = resolve(filePath);
  const opts = compilerOptions();
  const host = ts.createCompilerHost(opts);
  const { fileExists, readFile, getSourceFile } = host;
  const isTarget = (f: string) => resolve(f) === target;
  host.fileExists = (f) => isTarget(f) || fileExists.call(host, f);
  host.readFile = (f) => (isTarget(f) ? code : readFile.call(host, f));
  host.getSourceFile = (f, language, ...rest) =>
    isTarget(f)
      ? ts.createSourceFile(f, code, language)
      : getSourceFile.call(host, f, language, ...rest);

  previous = ts.createProgram({ rootNames: [target], options: opts, host, oldProgram: previous });
  const diagnostics = ts.getPreEmitDiagnostics(previous, previous.getSourceFile(target));
  return diagnostics.slice(0, MAX_DIAGNOSTICS).map(format);
}
