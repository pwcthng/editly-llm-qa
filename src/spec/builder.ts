import { existsSync } from "node:fs";
import { extname, isAbsolute, join, relative, sep } from "node:path";
import JSON5 from "json5";
import { config } from "../config.js";
import type { Clip, Layer, TestCase } from "../schemas/index.js";
import { writeText } from "../util.js";

type EditlyLayer = Record<string, unknown> & { type: string };

interface EditlySpec {
  outPath: string;
  width?: number;
  height?: number;
  fps?: number;
  defaults: { transition: null | { name: string; duration: number }; layer?: { fontPath: string } };
  clips: {
    duration?: number;
    transition?: { name: string; duration: number } | null;
    layers: EditlyLayer[];
  }[];
  audioFilePath?: string;
  loopAudio?: boolean;
  keepSourceAudio?: boolean;
  clipsAudioVolume?: number;
  outputVolume?: number;
  audioTracks?: Record<string, unknown>[];
}

interface BuildOptions {
  fixturesDir?: string;
  fontPath?: string | null;
}

const SUBDIRS: Record<string, string> = {
  ".mp4": "videos",
  ".mov": "videos",
  ".mkv": "videos",
  ".webm": "videos",
  ".png": "images",
  ".jpg": "images",
  ".jpeg": "images",
  ".gif": "images",
  ".wav": "audio",
  ".mp3": "audio",
  ".m4a": "audio",
  ".aac": "audio",
  ".ogg": "audio",
};

export function resolveFixture(name: string, fixturesDir = config.fixturesDir): string {
  const subdir = SUBDIRS[extname(name).toLowerCase()];
  return subdir ? join(fixturesDir, subdir, name) : join(fixturesDir, name);
}

export function portablePath(path: string): string {
  const rel = relative(config.root, path);
  return rel.startsWith("..") || isAbsolute(rel) ? path : rel.split(sep).join("/");
}

function compact<T extends Record<string, unknown>>(obj: T): T {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T;
}

function buildLayer(layer: Layer, fixture: (name: string) => string): EditlyLayer {
  switch (layer.type) {
    case "fill-color":
      return { type: "fill-color", color: layer.color };
    case "video":
      return compact({
        type: "video",
        path: fixture(layer.fixture),
        cutFrom: layer.cutFrom,
        cutTo: layer.cutTo,
        resizeMode: layer.resizeMode,
        mixVolume: layer.mixVolume,
      });
    case "image":
      return compact({ type: "image", path: fixture(layer.fixture), resizeMode: layer.resizeMode });
    case "title":
      return compact({
        type: "title",
        text: layer.text,
        textColor: layer.textColor,
        position: layer.position,
      });
    case "audio":
      return compact({
        type: "audio",
        path: fixture(layer.fixture),
        cutFrom: layer.cutFrom,
        cutTo: layer.cutTo,
        mixVolume: layer.mixVolume,
      });
  }
}

function buildClip(clip: Clip, fixture: (name: string) => string): EditlySpec["clips"][number] {
  return compact({
    duration: clip.duration,
    transition: clip.transition,
    layers: clip.layers.map((l) => buildLayer(l, fixture)),
  });
}

export function buildSpec(tc: TestCase, outPath: string, opts: BuildOptions = {}): EditlySpec {
  const fixturesDir = opts.fixturesDir ?? config.fixturesDir;
  const fixture = (name: string) => portablePath(resolveFixture(name, fixturesDir));
  const fontPath = opts.fontPath === undefined ? config.fontPath : opts.fontPath;
  const { input } = tc;
  const usesTitle = input.clips.some((c) => c.layers.some((l) => l.type === "title"));

  return compact({
    outPath,
    width: input.width,
    height: input.height,
    fps: input.fps,
    defaults: {
      transition: null,
      ...(usesTitle && fontPath && existsSync(fontPath)
        ? { layer: { fontPath: portablePath(fontPath) } }
        : {}),
    },
    clips: input.clips.map((c) => buildClip(c, fixture)),
    audioFilePath: input.audioFile ? fixture(input.audioFile) : undefined,
    loopAudio: input.loopAudio,
    keepSourceAudio: input.keepSourceAudio,
    clipsAudioVolume: input.clipsAudioVolume,
    outputVolume: input.outputVolume,
    audioTracks: input.audioTracks?.map((t) =>
      compact({
        path: fixture(t.fixture),
        mixVolume: t.mixVolume,
        cutFrom: t.cutFrom,
        cutTo: t.cutTo,
        start: t.start,
      }),
    ),
  });
}

export function outputExtension(tc: TestCase): string {
  return tc.input.outFormat === "gif" ? "gif" : "mp4";
}

export function serializeSpec(spec: EditlySpec): string {
  return `${JSON5.stringify(spec, null, 2)}\n`;
}

export async function writeSpec(
  tc: TestCase,
  specsDir: string,
  outDir: string,
  opts?: BuildOptions,
) {
  const outPath = join(outDir, `${tc.test_id}.${outputExtension(tc)}`);
  const spec = buildSpec(tc, outPath, opts);
  const specPath = join(specsDir, `${tc.test_id}.json5`);
  await writeText(specPath, serializeSpec(spec));
  return { spec, specPath };
}
