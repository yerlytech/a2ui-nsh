import { describe, expect, test } from "nsh/test";
import { formAnswerText } from "./form_answer";

describe("Form answer value", () => {
  test("draws nothing before an answer, without the key, or with an empty value", () => {
    expect(formAnswerText(undefined, "portal")).toBe(undefined);
    expect(formAnswerText(null, "portal")).toBe(undefined);
    expect(formAnswerText({ other: "https://portal.test/x" }, "portal")).toBe(undefined);
    expect(formAnswerText({ portal: "" }, "portal")).toBe(undefined);
    expect(formAnswerText({ portal: 42 }, "portal")).toBe(undefined);
    expect(formAnswerText({ portal: "https://portal.test/x" }, undefined)).toBe(undefined);
    expect(formAnswerText({ portal: "https://portal.test/x" }, "")).toBe(undefined);
  });

  test("a full URL value is shown as it came", () => {
    expect(formAnswerText({ portal: "https://portal.test/invite/abc" }, "portal", "https://app.test")).toBe(
      "https://portal.test/invite/abc",
    );
  });

  test("a path with serverOrigin is shown as origin plus path", () => {
    expect(formAnswerText({ portal: "/invite/abc" }, "portal", "https://app.test")).toBe(
      "https://app.test/invite/abc",
    );
    expect(formAnswerText({ portal: "/invite/abc" }, "portal", "https://app.test/")).toBe(
      "https://app.test/invite/abc",
    );
  });

  test("a path without serverOrigin is shown as the path", () => {
    expect(formAnswerText({ portal: "/invite/abc" }, "portal")).toBe("/invite/abc");
  });

  test("any other value is shown as it came", () => {
    expect(formAnswerText({ portal: "invite/abc" }, "portal", "https://app.test")).toBe(
      "invite/abc",
    );
  });
});
