import { describe, expect, test } from "nsh/test";
import { parseFieldLinks, safeFieldLinkHref, splitLinkedSentence } from "./field_links";

const translate = (code: string): string =>
  ({
    "consent.privacy": "privacy notice",
    "consent.terms": "terms",
    "consent.card": "Card",
    "consent.hidden": "",
  })[code] ?? code;

describe("Field links", () => {
  test("malformed entries are dropped", () => {
    expect(
      parseFieldLinks([
        { phrase: "consent.privacy", href: "/privacy" },
        { phrase: 42, href: "/number" },
        { phrase: "consent.missing-href" },
        { phrase: "consent.number-href", href: 7 },
        "not an entry",
        null,
        ["not", "an", "entry"],
      ]),
    ).toEqual([{ phrase: "consent.privacy", href: "/privacy" }]);
    expect(parseFieldLinks({ phrase: "consent.privacy", href: "/privacy" })).toEqual([]);
  });

  test("a phrase inside the sentence becomes a link and the text around it stays", () => {
    expect(
      splitLinkedSentence(
        "I accept the privacy notice.",
        [{ phrase: "consent.privacy", href: "/privacy" }],
        translate,
      ),
    ).toEqual([
      { key: 0, text: "I accept the " },
      { key: 1, text: "privacy notice", href: "/privacy" },
      { key: 2, text: "." },
    ]);
  });

  test("a phrase used twice links both places", () => {
    const parts = splitLinkedSentence(
      "Read the terms and the terms again.",
      [{ phrase: "consent.terms", href: "/terms" }],
      translate,
    );
    expect(parts.filter((part) => part.href !== undefined).map((part) => part.text)).toEqual([
      "terms",
      "terms",
    ]);
    expect(parts.map((part) => part.text).join("")).toBe("Read the terms and the terms again.");
  });

  test("a phrase the sentence does not contain is appended as a link", () => {
    const parts = splitLinkedSentence(
      "I accept.",
      [{ phrase: "consent.card", href: "/card" }],
      translate,
    );
    expect(parts.map((part) => part.text).join("")).toBe("I accept. Card");
    expect(parts[parts.length - 1]).toEqual({ key: 2, text: "Card", href: "/card" });
  });

  test("an empty translation is skipped", () => {
    expect(
      splitLinkedSentence(
        "I accept.",
        [{ phrase: "consent.hidden", href: "/hidden" }],
        translate,
      ),
    ).toEqual([{ key: 0, text: "I accept." }]);
  });

  test("a path is kept as it came and an unsafe scheme is refused", () => {
    expect(safeFieldLinkHref("/terms?from=signup")).toBe("/terms?from=signup");
    expect(safeFieldLinkHref("https://xlarge.test/terms")).toBe("https://xlarge.test/terms");
    expect(safeFieldLinkHref("javascript:alert(1)")).toBeUndefined();
    expect(safeFieldLinkHref("data:text/html,hi")).toBeUndefined();
  });
});
