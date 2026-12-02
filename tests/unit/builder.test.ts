import { describe, expect, it } from "vitest";
import JSON5 from "json5";
import { TestCase, type TestCaseInput } from "../../src/schemas/index.js";
import {
  buildSpec,
  outputExtension,
  resolveFixture,
  serializeSpec,
} from "../../src/spec/builder.js";

const FIX = "/fx";
const make = (input: TestCaseInput["input"]): TestCase =>
  TestCase.parse({
    test_id: "TC-M1-01",
    requirement_id: "REQ-TIMELINE-001",
    title: "builder test",
    type: "positive",
    oracles: ["EXIT"],
    input,
    expected: { exit_code: 0 },
  });
const build = (input: TestCaseInput["input"]) =>
  buildSpec(make(input), "/out/x.mp4", { fixturesDir: FIX, fontPath: null });

describe("buildSpec", () => {
  it("disables default transitions and copies output settings", () => {
    const spec = build({
      width: 320,
      height: 240,
      fps: 25,
      clips: [{ duration: 1, layers: [{ type: "fill-color", color: "#FF0000" }] }],
    });
    expect(spec).toEqual({
      outPath: "/out/x.mp4",
      width: 320,
      height: 240,
      fps: 25,
      defaults: { transition: null },
      clips: [{ duration: 1, layers: [{ type: "fill-color", color: "#FF0000" }] }],
    });
  });

  it("maps video layers to fixture paths with cut and resize options", () => {
    const spec = build({
      clips: [
        {
          layers: [
            {
              type: "video",
              fixture: "red_2s.mp4",
              cutFrom: 0.5,
              cutTo: 1,
              resizeMode: "cover",
              mixVolume: 0.5,
            },
          ],
        },
      ],
    });
    expect(spec.clips[0]!.layers[0]).toEqual({
      type: "video",
      path: "/fx/videos/red_2s.mp4",
      cutFrom: 0.5,
      cutTo: 1,
      resizeMode: "cover",
      mixVolume: 0.5,
    });
    expect(spec.width).toBeUndefined();
  });

  it("maps image, title and audio layers", () => {
    const spec = build({
      clips: [
        {
          duration: 2,
          layers: [
            { type: "image", fixture: "red.png", resizeMode: "contain" },
            { type: "title", text: "Hello", textColor: "#FFFFFF", position: "top" },
            { type: "audio", fixture: "tone_440_5s.wav", cutFrom: 1, mixVolume: 2 },
          ],
        },
      ],
    });
    expect(spec.clips[0]!.layers).toEqual([
      { type: "image", path: "/fx/images/red.png", resizeMode: "contain" },
      { type: "title", text: "Hello", textColor: "#FFFFFF", position: "top" },
      { type: "audio", path: "/fx/audio/tone_440_5s.wav", cutFrom: 1, mixVolume: 2 },
    ]);
  });

  it("keeps explicit clip transitions, including null", () => {
    const spec = build({
      clips: [
        {
          duration: 1,
          transition: { name: "fade", duration: 0.5 },
          layers: [{ type: "fill-color", color: "#000000" }],
        },
        { duration: 1, transition: null, layers: [{ type: "fill-color", color: "#FFFFFF" }] },
      ],
    });
    expect(spec.clips[0]!.transition).toEqual({ name: "fade", duration: 0.5 });
    expect(spec.clips[1]!.transition).toBeNull();
  });

  it("maps global audio options", () => {
    const spec = build({
      audioFile: "tone_440_5s.wav",
      loopAudio: true,
      keepSourceAudio: true,
      clipsAudioVolume: 0.5,
      outputVolume: 0,
      audioTracks: [{ fixture: "tone_1000_2s.wav", start: 1, mixVolume: 0.3 }],
      clips: [{ duration: 1, layers: [{ type: "fill-color", color: "#000000" }] }],
    });
    expect(spec).toMatchObject({
      audioFilePath: "/fx/audio/tone_440_5s.wav",
      loopAudio: true,
      keepSourceAudio: true,
      clipsAudioVolume: 0.5,
      outputVolume: 0,
      audioTracks: [{ path: "/fx/audio/tone_1000_2s.wav", start: 1, mixVolume: 0.3 }],
    });
  });

  it("keeps invalid input as-is for negative tests", () => {
    const spec = build({ clips: [{ duration: -1, layers: [] }] });
    expect(spec.clips).toEqual([{ duration: -1, layers: [] }]);
  });

  it("is deterministic and serializes to JSON5", () => {
    const input = {
      clips: [{ duration: 1, layers: [{ type: "fill-color" as const, color: "#123456" }] }],
    };
    const a = serializeSpec(build(input));
    expect(serializeSpec(build(input))).toBe(a);
    expect(JSON5.parse(a)).toEqual(build(input));
  });

  it("resolves fixtures by extension and output extension by format", () => {
    expect(resolveFixture("a.MP4", "/f")).toBe("/f/videos/a.MP4");
    expect(resolveFixture("a.wav", "/f")).toBe("/f/audio/a.wav");
    expect(resolveFixture("a.jpg", "/f")).toBe("/f/images/a.jpg");
    expect(resolveFixture("a.xyz", "/f")).toBe("/f/a.xyz");
    expect(outputExtension(make({ outFormat: "gif", clips: [] }))).toBe("gif");
    expect(outputExtension(make({ clips: [] }))).toBe("mp4");
  });
});

describe("portable fixture paths", () => {
  it("writes fixture paths relative to the repo root when fixtures live inside it", async () => {
    const { config } = await import("../../src/config.js");
    const spec = buildSpec(
      make({ clips: [{ layers: [{ type: "video", fixture: "red_2s.mp4" }] }] }),
      "/out/x.mp4",
      {
        fixturesDir: config.fixturesDir,
        fontPath: null,
      },
    );
    expect(spec.clips[0]!.layers[0]!.path).toBe("fixtures/videos/red_2s.mp4");
  });
});
