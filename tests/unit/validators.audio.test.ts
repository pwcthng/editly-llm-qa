import { describe, expect, it } from "vitest";
import { loadManifest } from "../../src/fixtures.js";
import {
  expectAudible,
  expectFrequency,
  expectHasAudio,
  expectMeanVolume,
  expectSilent,
  silences,
  toneFrequency,
  volume,
} from "../../src/validators/index.js";
import { fakeRun, fixture } from "./helpers.js";

describe("audio validators", () => {
  it("measures volume and frequency of tone fixtures", async () => {
    const manifest = await loadManifest();
    for (const f of manifest.fixtures.filter((x) => x.audio?.frequency_hz)) {
      const stats = await volume(fixture(f.path));
      expect(stats!.meanDb, f.name).toBeCloseTo(f.audio!.mean_volume_db!, 0);
      expect(stats!.maxDb, f.name).toBeCloseTo(f.audio!.max_volume_db!, 0);
      const hz = await toneFrequency(fixture(f.path));
      expect(Math.abs(hz! - f.audio!.frequency_hz!), f.name).toBeLessThanOrEqual(5);
    }
  });

  it("red_2s.mp4 has audible 440 Hz audio", async () => {
    const run = fakeRun(fixture("videos/red_2s.mp4"));
    expect((await expectHasAudio(run)).passed).toBe(true);
    expect((await expectAudible(run)).passed).toBe(true);
    expect((await expectFrequency(run, 440, 10)).passed).toBe(true);
    expect((await expectFrequency(run, 1000, 10)).passed).toBe(false);
    expect((await expectSilent(run)).passed).toBe(false);
    expect((await expectMeanVolume(run, -12, -6)).passed).toBe(true);
  });

  it("detects silence", async () => {
    const run = fakeRun(fixture("audio/silence_3s.wav"));
    expect((await expectSilent(run)).passed).toBe(true);
    expect((await expectAudible(run)).passed).toBe(false);
    const ranges = await silences(fixture("audio/silence_3s.wav"));
    expect(ranges).toHaveLength(1);
    expect(ranges[0]!.duration).toBeCloseTo(3, 1);
  });

  it("measures a sub-range", async () => {
    const run = fakeRun(fixture("audio/tone_440_5s.wav"));
    expect((await expectAudible(run, { start: 1, end: 2 })).passed).toBe(true);
    expect((await expectFrequency(run, 440, 10, { start: 3, end: 4 })).passed).toBe(true);
  });

  it("treats a video without an audio stream as silent and not audible", async () => {
    const run = fakeRun(fixture("videos/yellow_noaudio_1s.mp4"));
    expect((await expectHasAudio(run, false)).passed).toBe(true);
    expect((await expectSilent(run)).passed).toBe(true);
    expect((await expectAudible(run)).passed).toBe(false);
  });
});
