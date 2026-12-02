import { statSync } from "node:fs";
import { activeFault } from "../config.js";
import type { AssertionResult, RunResult } from "../schemas/index.js";
import { exec } from "../util.js";
import { assertion, errorResult, missingOutput, round } from "./common.js";

export interface MediaMeta {
  duration: number;
  width: number | null;
  height: number | null;
  fps: number | null;
  videoStreams: number;
  audioStreams: number;
  videoCodec: string | null;
  audioCodec: string | null;
  formatName: string;
}

interface FfprobeStream {
  codec_type: string;
  codec_name?: string;
  width?: number;
  height?: number;
  r_frame_rate?: string;
  avg_frame_rate?: string;
  duration?: string;
}

const probeCache = new Map<string, MediaMeta>();

function parseRate(rate?: string): number | null {
  if (!rate) return null;
  const [n, d] = rate.split("/").map(Number);
  if (!n || !d) return null;
  return n / d;
}

export async function probe(file: string): Promise<MediaMeta> {
  const key = `${file}:${statSync(file).mtimeMs}`;
  const hit = probeCache.get(key);
  if (hit) return hit;

  const res = await exec("ffprobe", [
    "-v",
    "error",
    "-show_format",
    "-show_streams",
    "-of",
    "json",
    file,
  ]);
  if (res.code !== 0) throw new Error(`ffprobe failed: ${res.stderr.trim()}`);
  const data = JSON.parse(res.stdout) as {
    streams: FfprobeStream[];
    format: { duration?: string; format_name: string };
  };
  const video = data.streams.find((s) => s.codec_type === "video");
  const audio = data.streams.find((s) => s.codec_type === "audio");
  const meta: MediaMeta = {
    duration: Number(data.format.duration ?? video?.duration ?? 0),
    width: video?.width ?? null,
    height: video?.height ?? null,
    fps: parseRate(video?.avg_frame_rate) ?? parseRate(video?.r_frame_rate),
    videoStreams: data.streams.filter((s) => s.codec_type === "video").length,
    audioStreams: data.streams.filter((s) => s.codec_type === "audio").length,
    videoCodec: video?.codec_name ?? null,
    audioCodec: audio?.codec_name ?? null,
    formatName: data.format.format_name,
  };
  probeCache.set(key, meta);
  return meta;
}

export async function expectDuration(
  run: RunResult,
  seconds: number,
  tolerance = 0.1,
): Promise<AssertionResult> {
  const expectedSeconds = activeFault() === "wrong_assertion" ? seconds + 1 : seconds;
  const expected = { seconds: expectedSeconds, tolerance };
  const missing = missingOutput(run, "META", "duration", expected);
  if (missing) return missing;
  try {
    const { duration } = await probe(run.output_path);
    return assertion(
      run,
      "META",
      "duration",
      expected,
      round(duration),
      Math.abs(duration - expectedSeconds) <= tolerance,
    );
  } catch (err) {
    return errorResult(run, "META", "duration", expected, err);
  }
}

export async function expectSize(
  run: RunResult,
  width: number,
  height: number,
): Promise<AssertionResult> {
  const expected = { width, height };
  const missing = missingOutput(run, "META", "size", expected);
  if (missing) return missing;
  try {
    const meta = await probe(run.output_path);
    const actual = { width: meta.width, height: meta.height };
    return assertion(
      run,
      "META",
      "size",
      expected,
      actual,
      meta.width === width && meta.height === height,
    );
  } catch (err) {
    return errorResult(run, "META", "size", expected, err);
  }
}

export async function expectFps(
  run: RunResult,
  fps: number,
  tolerance = 0.01,
): Promise<AssertionResult> {
  const expected = { fps, tolerance };
  const missing = missingOutput(run, "META", "fps", expected);
  if (missing) return missing;
  try {
    const meta = await probe(run.output_path);
    const actual = meta.fps === null ? null : round(meta.fps);
    return assertion(
      run,
      "META",
      "fps",
      expected,
      actual,
      actual !== null && Math.abs(actual - fps) <= tolerance,
    );
  } catch (err) {
    return errorResult(run, "META", "fps", expected, err);
  }
}

export async function expectStreams(
  run: RunResult,
  streams: { video?: number; audio?: number },
): Promise<AssertionResult> {
  const missing = missingOutput(run, "META", "streams", streams);
  if (missing) return missing;
  try {
    const meta = await probe(run.output_path);
    const actual = { video: meta.videoStreams, audio: meta.audioStreams };
    const passed =
      (streams.video === undefined || streams.video === actual.video) &&
      (streams.audio === undefined || streams.audio === actual.audio);
    return assertion(run, "META", "streams", streams, actual, passed);
  } catch (err) {
    return errorResult(run, "META", "streams", streams, err);
  }
}
