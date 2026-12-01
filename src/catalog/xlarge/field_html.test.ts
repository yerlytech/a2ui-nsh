// One rule each for the pure part of the xlarge Field rich-text box.

import { describe, expect, test } from "nsh/test";
import { draftHtml, linkAddress } from "./field_html";

describe("xlarge Field html draft", () => {
  test("a document with text is its serialized HTML", () => {
    expect(draftHtml("<p>Hello <strong>there</strong></p>", "Hello there")).toBe(
      "<p>Hello <strong>there</strong></p>",
    );
  });

  test("whitespace-only text holds an empty string, not a leftover <br>", () => {
    expect(draftHtml("<p><br></p>", "")).toBe("");
    expect(draftHtml("<p> </p>", " \n ")).toBe("");
  });
});

describe("xlarge Field html link address", () => {
  test("an https address with no space is accepted", () => {
    expect(linkAddress("https://example.com/a")).toBe("https://example.com/a");
  });

  test("an address with a space is refused", () => {
    expect(linkAddress("https://example.com/a b")).toBeUndefined();
  });

  test("javascript, data and a bare word are refused", () => {
    expect(linkAddress("javascript:alert(1)")).toBeUndefined();
    expect(linkAddress("data:text/html,x")).toBeUndefined();
    expect(linkAddress("example.com")).toBeUndefined();
  });
});
