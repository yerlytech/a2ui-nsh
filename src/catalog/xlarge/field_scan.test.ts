import { describe, expect, test } from "nsh/test";
import { fieldScans, scanOutcome } from "./field_scan";

describe("xlarge Field scan property", () => {
  test("reads scan only when it is literally true and the host has a camera", () => {
    expect(fieldScans(true, true)).toBe(true);
    expect(fieldScans("true", true)).toBe(false);
    expect(fieldScans(1, true)).toBe(false);
    expect(fieldScans(undefined, true)).toBe(false);
    expect(fieldScans(false, true)).toBe(false);
    expect(fieldScans(true, false)).toBe(false);
  });
});

describe("xlarge Field scan answer", () => {
  test("a non-empty answer fills the draft as typed", () => {
    expect(scanOutcome({ kind: "answer", code: "4006381333931" })).toEqual({
      kind: "fill",
      code: "4006381333931",
    });
  });

  test("null, an empty answer and an abort change nothing", () => {
    expect(scanOutcome({ kind: "answer", code: null })).toEqual({ kind: "nothing" });
    expect(scanOutcome({ kind: "answer", code: "" })).toEqual({ kind: "nothing" });
    expect(scanOutcome({ kind: "aborted" })).toEqual({ kind: "nothing" });
  });

  test("a rejection means no camera", () => {
    expect(scanOutcome({ kind: "refused" })).toEqual({ kind: "refused" });
  });
});
