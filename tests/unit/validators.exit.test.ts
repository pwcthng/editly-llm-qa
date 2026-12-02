import { describe, expect, it } from "vitest";
import { expectExit, expectNoTimeout, expectStderr } from "../../src/validators/index.js";
import { fakeRun } from "./helpers.js";

describe("exit validators", () => {
  it("checks the exit code", () => {
    expect(expectExit(fakeRun("x"), 0)).toMatchObject({ passed: true, layer: "EXIT", actual: 0 });
    expect(expectExit(fakeRun("x", { exit_code: 1 }), 0).passed).toBe(false);
    expect(expectExit(fakeRun("x", { exit_code: 1 }), 1).passed).toBe(true);
  });

  it("fails on timeout even if the code matches", () => {
    const run = fakeRun("x", { exit_code: -1, timed_out: true });
    expect(expectExit(run, -1).passed).toBe(false);
    expect(expectNoTimeout(run).passed).toBe(false);
  });

  it("searches stderr case-insensitively", () => {
    const run = fakeRun("x", {
      exit_code: 1,
      stderr: "Caught error AssertionError: clip.layers must be an array",
    });
    expect(expectStderr(run, "clip.layers must be").passed).toBe(true);
    expect(expectStderr(run, "ENOENT").passed).toBe(false);
  });
});
