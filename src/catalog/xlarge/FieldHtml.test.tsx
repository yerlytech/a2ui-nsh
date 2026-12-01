// One rule per test for the xlarge Field rich-text box: the box is a
// RichEditor, its format buttons are named by the fields.html codes, the draft
// holds the serialized HTML, and the link box takes only an https address.

import { describe, expect, open, test } from "nsh/test";
import {
  HARNESS,
  harnessOptions,
  reportedErrors,
  sentActions,
  surfaceMessages,
} from "./test_support";

const WORDS = {
  "fields.html.body": "Body",
  "fields.html.bold": "Bold",
  "fields.html.italic": "Italic",
  "fields.html.link": "Link",
  "action.apply": "Apply",
  "action.cancel": "Cancel",
  "action.save": "Save",
};

const EDITOR = "id:s.html:body";
const BOLD = "id:s.html:body:bold";
const ITALIC = "id:s.html:body:italic";
const LINK = "id:s.html:body:link";
const ADDRESS = "id:s.html:body:link:address";
const APPLY = "id:s.html:body:link:apply";
const CANCEL = "id:s.html:body:link:cancel";
const SUBMIT = "id:s.html:root:submit";

function htmlForm(
  surfaceId: string,
  field: Record<string, unknown> = {},
): unknown[] {
  return surfaceMessages(surfaceId, [
    {
      id: "root",
      component: "Form",
      submit: "save.body",
      submitLabel: "action.save",
      children: ["body"],
    },
    {
      id: "body",
      component: "Field",
      field: "body",
      input: "html",
      label: "fields.html.body",
      ...field,
    },
  ]);
}

function appFor(field: Record<string, unknown> = {}) {
  return open(HARNESS, harnessOptions(htmlForm("s.html", field), WORDS));
}

describe("xlarge catalog Field html input", () => {
  test("draws a multi-line rich-text box named by the label, not a plain Input", async () => {
    const app = await appFor();
    expect(reportedErrors(app)).toEqual([]);
    expect(app.shows(EDITOR)).toBe(true);
    expect(app.accessibility("label:Body")?.name).toBe("Body");
    expect(app.value(EDITOR)).toBe("");
    expect(app.shows(BOLD)).toBe(true);
    expect(app.layout(EDITOR)?.height).toBeGreaterThanOrEqual(88);
  });

  test("the three format buttons are keyboard reachable and named by their codes", async () => {
    const app = await open(HARNESS, {
      ...harnessOptions(htmlForm("s.html"), WORDS),
      platform: "macos",
    });
    expect(app.accessibility(BOLD)?.name).toBe("Bold");
    expect(app.accessibility(ITALIC)?.name).toBe("Italic");
    expect(app.accessibility(LINK)?.name).toBe("Link");
    await app.keyboard.press("tab");
    await app.keyboard.press("tab");
    await app.keyboard.press("tab");
    await app.keyboard.press("enter");
    expect(app.shows(ADDRESS)).toBe(true);
  });

  test("typing fills the draft with HTML and a Form submit sends it as a string", async () => {
    const app = await appFor();
    await app.type(EDITOR, "Hello");
    await app.press(SUBMIT);
    expect(sentActions(app)[0]?.context).toEqual({ body: "<p>Hello</p>" });
  });

  test("bold applied to a selection sends <strong>", async () => {
    const app = await appFor();
    await app.type(EDITOR, "Hello");
    await app.keyboard.press("mod+a");
    await app.press(BOLD);
    await app.press(SUBMIT);
    expect(String(sentActions(app)[0]?.context.body)).toContain(
      "<strong>Hello</strong>",
    );
  });

  test("an emptied box holds no leftover <br> and is left out of the submit", async () => {
    const app = await appFor();
    await app.type(EDITOR, "Hello");
    await app.clear(EDITOR);
    await app.press(SUBMIT);
    expect(sentActions(app)[0]?.context).toEqual({});
  });

  test("a default HTML value opens in the box", async () => {
    const app = await appFor({ default: "<p>Default <strong>text</strong></p>" });
    expect(app.texts()).toContain("Default text");
    await app.press(SUBMIT);
    expect(sentActions(app)[0]?.context).toEqual({
      body: "<p>Default <strong>text</strong></p>",
    });
  });

  test("an https link is applied to the selection", async () => {
    const app = await appFor();
    await app.type(EDITOR, "Hello");
    await app.keyboard.press("mod+a");
    await app.press(LINK);
    await app.type(ADDRESS, "https://example.com");
    await app.press(APPLY);
    await app.press(SUBMIT);
    expect(String(sentActions(app)[0]?.context.body)).toContain(
      `<a href="https://example.com">Hello</a>`,
    );
  });

  test("a javascript address is refused and links nothing", async () => {
    const app = await appFor();
    await app.type(EDITOR, "Hello");
    await app.keyboard.press("mod+a");
    await app.press(LINK);
    await app.type(ADDRESS, "javascript:alert(1)");
    await app.press(APPLY);
    expect(app.shows(ADDRESS)).toBe(false);
    await app.press(SUBMIT);
    expect(sentActions(app)[0]?.context).toEqual({ body: "<p>Hello</p>" });
  });

  test("cancel closes the link box and links nothing", async () => {
    const app = await appFor();
    await app.type(EDITOR, "Hello");
    await app.keyboard.press("mod+a");
    await app.press(LINK);
    await app.press(CANCEL);
    expect(app.shows(ADDRESS)).toBe(false);
    await app.press(SUBMIT);
    expect(sentActions(app)[0]?.context).toEqual({ body: "<p>Hello</p>" });
  });

  test("a required empty box shows the field required error and sends nothing", async () => {
    const app = await appFor({ checks: ["required"] });
    await app.press(SUBMIT);
    expect(app.shows("id:s.html:body:error")).toBe(true);
    expect(app.texts()).toContain("Required");
    expect(sentActions(app)).toEqual([]);
  });
});
