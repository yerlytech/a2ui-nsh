// One rule per test for the xlarge `Field` scan button: the host is faked by
// the harness (`scan: true` posts `a2ui.scan` and waits for
// `a2ui.scanAnswer`); the fixture is synthetic, in the shape of one real
// stock receive box that sets `scan = true`.

import { describe, expect, open, test } from "nsh/test";
import fixture from "../../../tests/fixtures/xlarge/field-scan-synthetic.json";
import {
  HARNESS,
  harnessOptions,
  reportedErrors,
  sentActions,
  surfaceMessages,
} from "./test_support";

const MESSAGES: unknown[] = [...fixture.messages];

const WORDS = {
  "stock.field.barcode": "Barcode",
  "action.save": "Save",
  "shell.action.scan": "Scan",
  "shell.text.scan": "Point the camera at the code",
  "action.cancel": "Cancel",
  "shell.text.no_camera": "No camera available",
};

const INPUT = "id:synthetic.scan:barcode";
const SCAN = "id:synthetic.scan:barcode:scan";
const CANCEL = "id:synthetic.scan:barcode:scan:cancel";
const WAITING = "id:synthetic.scan:barcode:scan:waiting";
const SCAN_ERROR = "id:synthetic.scan:barcode:scan:error";
const SUBMIT = "id:synthetic.scan:root:submit";

function scanApp() {
  return open(HARNESS, harnessOptions(MESSAGES, WORDS, { scan: true }));
}

function aborted(app: { host: { posts(): { name: string }[] } }): number {
  return app.host.posts().filter((post) => post.name === "a2ui.scanAborted").length;
}

describe("xlarge catalog Field scan", () => {
  test("without the scan option the field draws no scan button", async () => {
    const app = await open(HARNESS, harnessOptions(MESSAGES, WORDS));
    expect(reportedErrors(app)).toEqual([]);
    expect(app.shows(SCAN)).toBe(false);
    expect(app.count(INPUT)).toBe(1);
  });

  test("scan: yes draws no button even when the host gives the option", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("synthetic.scan_off", [
          {
            id: "root",
            component: "Form",
            submit: "stock.receive",
            submitLabel: "action.save",
            children: ["barcode"],
          },
          {
            id: "barcode",
            component: "Field",
            field: "barcode",
            input: "text",
            label: "stock.field.barcode",
            scan: "yes",
          },
        ]),
        WORDS,
        { scan: true, skipValidation: true },
      ),
    );
    expect(app.shows("id:synthetic.scan_off:barcode:scan")).toBe(false);
  });

  test("scan: true with the option draws the named button below the box and the box keeps its name", async () => {
    const app = await scanApp();
    expect(reportedErrors(app)).toEqual([]);
    expect(app.shows(SCAN)).toBe(true);
    expect(app.accessibility(SCAN)?.name).toBe("Scan");
    expect(app.accessibility(INPUT)?.name).toBe("Barcode");
    const texts = app.texts();
    expect(texts.indexOf("Scan")).toBeGreaterThan(texts.indexOf("Barcode"));
  });

  test("pressing the scan button shows the scan line and a named Cancel button", async () => {
    const app = await scanApp();
    await app.press(SCAN);
    expect(app.shows(WAITING)).toBe(true);
    expect(app.texts()).toContain("Point the camera at the code");
    expect(app.accessibility(CANCEL)?.name).toBe("Cancel");
    await app.host.send("a2ui.scanAnswer", { value: null });
    await app.wait(0);
  });

  test("an answered code fills the draft and the Form submit then sends it", async () => {
    const app = await scanApp();
    await app.press(SCAN);
    await app.host.send("a2ui.scanAnswer", { value: "4006381333931" });
    await app.wait(0);
    expect(app.value(INPUT)).toBe("4006381333931");
    expect(app.shows(WAITING)).toBe(false);
    await app.press(SUBMIT);
    expect(sentActions(app)).toEqual([
      {
        name: "stock.receive",
        sourceComponentId: "root",
        context: { barcode: "4006381333931" },
      },
    ]);
  });

  test("a null answer leaves the draft as it was", async () => {
    const app = await scanApp();
    await app.type(INPUT, "typed");
    await app.press(SCAN);
    await app.host.send("a2ui.scanAnswer", { value: null });
    await app.wait(0);
    expect(app.value(INPUT)).toBe("typed");
    expect(app.shows(SCAN)).toBe(true);
    await app.press(SUBMIT);
    expect(sentActions(app)[0]?.context).toEqual({ barcode: "typed" });
  });

  test("Cancel leaves the draft, aborts the signal and a late answer changes nothing", async () => {
    const app = await scanApp();
    await app.type(INPUT, "typed");
    await app.press(SCAN);
    await app.press(CANCEL);
    expect(app.shows(WAITING)).toBe(false);
    expect(aborted(app)).toBe(1);
    await app.host.send("a2ui.scanAnswer", { value: "late" });
    await app.wait(0);
    expect(app.value(INPUT)).toBe("typed");
    await app.press(SUBMIT);
    expect(sentActions(app)[0]?.context).toEqual({ barcode: "typed" });
  });

  test("a rejection shows the no-camera line until the next press", async () => {
    const app = await scanApp();
    await app.press(SCAN);
    await app.host.send("a2ui.scanAnswer", { fails: true });
    await app.wait(0);
    expect(app.shows(SCAN_ERROR)).toBe(true);
    expect(app.texts()).toContain("No camera available");
    expect(reportedErrors(app)).toEqual([]);
    await app.press(SCAN);
    expect(app.shows(SCAN_ERROR)).toBe(false);
    await app.host.send("a2ui.scanAnswer", { value: null });
    await app.wait(0);
  });

  test("a scan never submits the Form", async () => {
    const app = await scanApp();
    await app.press(SCAN);
    await app.host.send("a2ui.scanAnswer", { value: "123456" });
    await app.wait(0);
    expect(sentActions(app)).toEqual([]);
  });

  test("the scan button is keyboard reachable", async () => {
    const app = await open(HARNESS, {
      ...harnessOptions(MESSAGES, WORDS, { scan: true }),
      platform: "macos",
    });
    await app.keyboard.press("tab");
    await app.keyboard.press("tab");
    await app.keyboard.press("enter");
    expect(app.shows(WAITING)).toBe(true);
    await app.host.send("a2ui.scanAnswer", { value: null });
    await app.wait(0);
  });
});
