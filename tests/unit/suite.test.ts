import { describe, expect, it } from "vitest";
import { parseVitestReport, refMatchesBranch } from "../../src/runner/suite.js";

describe("suite helpers", () => {
  it("matches editly refs to submodule branches", () => {
    expect(refMatchesBranch("main", "master")).toBe(true);
    expect(refMatchesBranch("main", "main")).toBe(true);
    expect(refMatchesBranch("mut-01", "mut-01-duration")).toBe(true);
    expect(refMatchesBranch("mut-01-duration", "mut-01-duration")).toBe(true);
    expect(refMatchesBranch("mut-01", "mut-02-fps")).toBe(false);
    expect(refMatchesBranch("main", "mut-01-duration")).toBe(false);
  });

  it("classifies vitest results into passed, failed, error and not executable", () => {
    const entries = parseVitestReport([
      {
        name: "/repo/tests/generated/r01/TC-M1-01.test.ts",
        status: "passed",
        assertionResults: [{ title: "TC-M1-01 ok", status: "passed" }],
      },
      {
        name: "/repo/tests/generated/r01/TC-M1-02.test.ts",
        status: "failed",
        assertionResults: [
          {
            title: "TC-M1-02 x",
            status: "failed",
            failureMessages: ["QcAssertionError: 1 assertion(s) failed"],
          },
        ],
      },
      {
        name: "/repo/tests/generated/r01/TC-M1-03.test.ts",
        status: "failed",
        assertionResults: [
          {
            title: "TC-M1-03 x",
            status: "failed",
            failureMessages: ["TypeError: run.foo is not a function"],
          },
        ],
      },
      {
        name: "/repo/tests/generated/r01/TC-M1-04.test.ts",
        status: "failed",
        message: "SyntaxError: Unexpected token",
        assertionResults: [],
      },
      {
        name: "/repo/tests/baseline/m1.test.ts",
        status: "passed",
        assertionResults: [{ title: "TC-M1-05 a", fullName: "M1 TC-M1-05 a", status: "skipped" }],
      },
    ]);
    expect(entries.map((e) => [e.test_id, e.status, e.executable])).toEqual([
      ["TC-M1-01", "passed", true],
      ["TC-M1-02", "failed", true],
      ["TC-M1-03", "error", false],
      ["TC-M1-04", "error", false],
      ["TC-M1-05", "skipped", false],
    ]);
  });
});
