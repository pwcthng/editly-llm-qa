import { z } from "zod";

const HexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const ResizeMode = z.enum(["contain", "contain-blur", "cover", "stretch"]);

const FillColorLayer = z.object({
  type: z.literal("fill-color"),
  color: HexColor,
});

const VideoLayer = z.object({
  type: z.literal("video"),
  fixture: z.string().min(1),
  cutFrom: z.number().optional(),
  cutTo: z.number().optional(),
  resizeMode: ResizeMode.optional(),
  mixVolume: z.number().optional(),
});

const ImageLayer = z.object({
  type: z.literal("image"),
  fixture: z.string().min(1),
  resizeMode: ResizeMode.optional(),
});

const TitleLayer = z.object({
  type: z.literal("title"),
  text: z.string(),
  textColor: HexColor.optional(),
  position: z.enum(["center", "top", "bottom"]).optional(),
});

const AudioLayer = z.object({
  type: z.literal("audio"),
  fixture: z.string().min(1),
  cutFrom: z.number().optional(),
  cutTo: z.number().optional(),
  mixVolume: z.number().optional(),
});

export const Layer = z.discriminatedUnion("type", [
  FillColorLayer,
  VideoLayer,
  ImageLayer,
  TitleLayer,
  AudioLayer,
]);
export type Layer = z.infer<typeof Layer>;

const Transition = z.object({
  name: z.string(),
  duration: z.number(),
});

export const Clip = z.object({
  duration: z.number().optional(),
  transition: Transition.nullable().optional(),
  layers: z.array(Layer),
});
export type Clip = z.infer<typeof Clip>;

const AudioTrack = z.object({
  fixture: z.string().min(1),
  mixVolume: z.number().optional(),
  cutFrom: z.number().optional(),
  cutTo: z.number().optional(),
  start: z.number().optional(),
});

const EditInput = z.object({
  width: z.number().int().optional(),
  height: z.number().int().optional(),
  fps: z.number().optional(),
  outFormat: z.enum(["mp4", "gif"]).default("mp4"),
  clips: z.array(Clip),
  audioFile: z.string().optional(),
  loopAudio: z.boolean().optional(),
  keepSourceAudio: z.boolean().optional(),
  clipsAudioVolume: z.number().optional(),
  outputVolume: z.number().optional(),
  audioTracks: z.array(AudioTrack).optional(),
});

const TimeRange = z.object({
  start: z.number().nonnegative(),
  end: z.number().positive(),
});

const FrameCheck = z.object({
  time: z.number().nonnegative(),
  region: z.enum(["center", "top", "bottom"]).default("center"),
  color: HexColor,
  tolerance: z.number().int().min(0).max(255).default(20),
});

const AudioExpect = z.object({
  present: z.boolean().default(true),
  mean_volume_min_db: z.number().optional(),
  mean_volume_max_db: z.number().optional(),
  frequency_hz: z.number().positive().optional(),
  frequency_tolerance_hz: z.number().positive().default(20),
  audible_ranges: z.array(TimeRange).default([]),
  silent_ranges: z.array(TimeRange).default([]),
});

export const Oracle = z.enum(["EXIT", "META", "FRAME", "AUDIO"]);
export type Oracle = z.infer<typeof Oracle>;

export const TestCase = z.object({
  test_id: z.string().regex(/^TC-M[1-5]-[0-9]{2}$/),
  requirement_id: z.string().regex(/^REQ-[A-Z]+-[0-9]{3}$/),
  title: z.string().min(5),
  type: z.enum(["positive", "negative", "boundary"]),
  oracles: z.array(Oracle).min(1),
  input: EditInput,
  expected: z.object({
    exit_code: z.number().int(),
    duration_seconds: z.number().positive().optional(),
    tolerance_seconds: z.number().positive().default(0.1),
    width: z.number().int().optional(),
    height: z.number().int().optional(),
    fps: z.number().optional(),
    frame_checks: z.array(FrameCheck).default([]),
    audio: AudioExpect.optional(),
    stderr_contains: z.string().optional(),
  }),
});
export type TestCase = z.infer<typeof TestCase>;
export type TestCaseInput = z.input<typeof TestCase>;

export const TestCaseList = z.object({
  test_cases: z.array(TestCase).min(1),
});
export type TestCaseList = z.infer<typeof TestCaseList>;

export const ReviewLabel = z.enum(["valid", "minor_fix", "rejected"]);
export type ReviewLabel = z.infer<typeof ReviewLabel>;

const ReviewEntry = z.object({
  test_id: z.string(),
  requirement_id: z.string(),
  module: z.string(),
  label: ReviewLabel,
  note: z.string().default(""),
});

export const Review = z.record(z.string(), ReviewEntry);
export type Review = z.infer<typeof Review>;

export const TestCaseFile = z.object({
  module: z.string(),
  requirement_file: z.string(),
  prompt_version: z.string(),
  model: z.string(),
  attempts: z.number().int(),
  generated_at: z.string(),
  test_cases: z.array(TestCase),
});
export type TestCaseFile = z.infer<typeof TestCaseFile>;
