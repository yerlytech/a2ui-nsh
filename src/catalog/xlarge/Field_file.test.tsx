// One rule per test for xlarge `Field` with `input: "file"`: the host's
// `upload` option is faked by the harness (it holds each answer until the test
// sends `a2ui.uploadAnswer`), and the fixture is synthetic because no real
// xlarge screen with a file field is captured.

import { describe, expect, open, test } from "nsh/test";
import fixture from "../../../tests/fixtures/xlarge/file-synthetic.json";
import {
  HARNESS,
  harnessOptions,
  reportedErrors,
  sentActions,
  surfaceMessages,
} from "./test_support";

const MESSAGES: unknown[] = [...fixture.messages];

const WORDS = {
  "crm.field.contract": "Contract",
  "action.save": "Save",
  "file.on_its_way": "On its way",
  "file.failed": "Could not upload",
};

const PICK = "id:synthetic.file:contract:pick";
const NAME = "id:synthetic.file:contract:name";
const SENDING = "id:synthetic.file:contract:sending";
const ERROR = "id:synthetic.file:contract:error";

interface Post {
  readonly name: string;
  readonly data?: unknown;
}

function uploads(app: { host: { posts(): Post[] } }): unknown[] {
  return app.host
    .posts()
    .filter((post) => post.name === "a2ui.upload")
    .map((post) => post.data);
}

function fileApp() {
  return open(HARNESS, harnessOptions(MESSAGES, WORDS, { upload: true }));
}

describe("xlarge catalog Field file input", () => {
  test("pressing the pick button calls upload once with accept and retention", async () => {
    const app = await fileApp();
    expect(reportedErrors(app)).toEqual([]);
    await app.press(PICK);
    expect(uploads(app)).toEqual([{ accept: ".pdf,image/*", retention: "90d" }]);
    await app.host.send("a2ui.uploadAnswer", { value: null });
    await app.wait(0);
  });

  test("a resolved attachment puts its id in the draft and shows its name", async () => {
    const app = await fileApp();
    await app.press(PICK);
    await app.host.send("a2ui.uploadAnswer", {
      value: { id: "att-7", name: "contract.pdf" },
    });
    await app.wait(0);
    expect(app.shows(NAME)).toBe(true);
    expect(app.texts()).toContain("contract.pdf");
    await app.press("id:synthetic.file:root:submit");
    expect(sentActions(app)).toEqual([
      {
        name: "crm.upload_contract",
        sourceComponentId: "root",
        context: { contract: "att-7" },
      },
    ]);
  });

  test("a cancelled pick leaves the draft empty and shows nothing", async () => {
    const app = await fileApp();
    await app.press(PICK);
    await app.host.send("a2ui.uploadAnswer", { value: null });
    await app.wait(0);
    expect(app.shows(NAME)).toBe(false);
    await app.press("id:synthetic.file:root:submit");
    expect(sentActions(app)).toEqual([
      { name: "crm.upload_contract", sourceComponentId: "root", context: {} },
    ]);
  });

  test("a refused upload shows the field error and leaves the draft empty", async () => {
    const app = await fileApp();
    await app.press(PICK);
    await app.host.send("a2ui.uploadAnswer", { fails: true });
    await app.wait(0);
    expect(app.shows(ERROR)).toBe(true);
    expect(app.texts()).toContain("Could not upload");
    expect(reportedErrors(app)).toEqual([]);
    await app.press("id:synthetic.file:root:submit");
    expect(sentActions(app)).toEqual([
      { name: "crm.upload_contract", sourceComponentId: "root", context: {} },
    ]);
  });

  test("a new pick clears the earlier id before its upload resolves", async () => {
    const app = await fileApp();
    await app.press(PICK);
    await app.host.send("a2ui.uploadAnswer", {
      value: { id: "att-1", name: "first.pdf" },
    });
    await app.wait(0);
    expect(app.texts()).toContain("first.pdf");
    await app.press(PICK);
    // The second upload is still pending; the first id is already gone.
    await app.press("id:synthetic.file:root:submit");
    expect(sentActions(app)).toEqual([
      { name: "crm.upload_contract", sourceComponentId: "root", context: {} },
    ]);
    expect(app.shows(NAME)).toBe(false);
    await app.host.send("a2ui.uploadAnswer", { value: null });
    await app.wait(0);
  });

  test("the pick button is disabled while its upload is on its way", async () => {
    const app = await fileApp();
    await app.press(PICK);
    expect(app.shows(SENDING)).toBe(true);
    expect(app.texts()).toContain("On its way");
    let refused = false;
    try {
      await app.press(PICK);
    } catch {
      refused = true;
    }
    expect(refused).toBe(true);
    expect(uploads(app)).toHaveLength(1);
    await app.host.send("a2ui.uploadAnswer", { value: null });
    await app.wait(0);
    expect(app.shows(SENDING)).toBe(false);
  });

  test("without upload the file field renders today's text box", async () => {
    const app = await open(HARNESS, harnessOptions(MESSAGES, WORDS));
    expect(reportedErrors(app)).toEqual([]);
    expect(app.shows(PICK)).toBe(false);
    expect(app.count("id:synthetic.file:contract")).toBe(1);
    await app.type("id:synthetic.file:contract", "att-typed");
    expect(app.value("id:synthetic.file:contract")).toBe("att-typed");
  });

  test("an absent accept and retention reach upload as no values", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("synthetic.file_absent", [
          {
            id: "root",
            component: "Form",
            submit: "crm.upload_contract",
            children: ["contract"],
          },
          {
            id: "contract",
            component: "Field",
            field: "contract",
            input: "file",
            label: "crm.field.contract",
          },
        ]),
        WORDS,
        { upload: true },
      ),
    );
    await app.press("id:synthetic.file_absent:contract:pick");
    expect(uploads(app)).toEqual([{}]);
    await app.host.send("a2ui.uploadAnswer", { value: null });
    await app.wait(0);
  });

  test("the pick button is keyboard reachable and named by the field label", async () => {
    const app = await open(HARNESS, {
      ...harnessOptions(MESSAGES, WORDS, { upload: true }),
      platform: "macos",
    });
    expect(app.accessibility(PICK)?.name).toBe("Contract");
    await app.keyboard.press("tab");
    await app.keyboard.press("enter");
    expect(uploads(app)).toHaveLength(1);
    await app.host.send("a2ui.uploadAnswer", { value: null });
    await app.wait(0);
  });
});
