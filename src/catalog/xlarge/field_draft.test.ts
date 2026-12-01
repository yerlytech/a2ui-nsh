import { describe, expect, test } from "nsh/test";
import { draftAsk, draftOutcome } from "./field_draft";

describe("xlarge Field draft ask", () => {
  test("builds the ask from the trimmed box text, the label and the form submit", () => {
    expect(draftAsk("  Fix the leak  ", "Complaint", "complaints.save")).toEqual({
      ask: "Fix the leak",
      purpose: "Complaint",
      for: "complaints.save",
    });
  });

  test("an empty or whitespace box asks nothing", () => {
    expect(draftAsk("", "Complaint", "complaints.save")).toBeUndefined();
    expect(draftAsk("   \n\t ", "Complaint", "complaints.save")).toBeUndefined();
    expect(draftAsk(null, "Complaint", "complaints.save")).toBeUndefined();
  });

  test("outside a form the ask carries an empty for", () => {
    expect(draftAsk("Fix", "Complaint", undefined)).toEqual({
      ask: "Fix",
      purpose: "Complaint",
      for: "",
    });
  });
});

describe("xlarge Field draft answer", () => {
  test("an answer with a text fills the draft", () => {
    expect(draftOutcome({ text: "The boiler leaks." }, false)).toEqual({
      kind: "fill",
      text: "The boiler leaks.",
    });
    expect(draftOutcome({ text: "" }, false)).toEqual({ kind: "fill", text: "" });
  });

  test("a refusal shows its code with params", () => {
    expect(
      draftOutcome({ code: "agents.draft_refused", params: { reason: "busy" } }, true),
    ).toEqual({
      kind: "refusal",
      code: "agents.draft_refused",
      params: { reason: "busy" },
    });
    expect(draftOutcome({ code: "agents.draft_refused" }, true)).toEqual({
      kind: "refusal",
      code: "agents.draft_refused",
    });
  });

  test("any other answer changes nothing", () => {
    expect(draftOutcome({ text: "kept" }, true)).toBeUndefined();
    expect(draftOutcome({ code: "agents.draft_refused" }, false)).toBeUndefined();
    expect(draftOutcome({ suggestions: ["one"] }, false)).toBeUndefined();
    expect(draftOutcome(null, false)).toBeUndefined();
    expect(draftOutcome("text", false)).toBeUndefined();
  });
});
