import { describe, expect, open, test } from "nsh/test";
import detailEdit from "../../../tests/fixtures/xlarge/detail-edit-synthetic.json";
import {
  HARNESS,
  harnessOptions,
  reportedErrors,
  sentActions,
} from "./test_support";

const WORDS = {
  "asset.field.active": "Active",
  "asset.field.archived": "Archived",
  "asset.field.owner": "Owner",
  "asset.field.bought": "Bought",
  "asset.field.amount": "Amount",
  "asset.field.note": "Note",
  "asset.field.serial": "Serial",
  "action.save": "Save",
};

const ROOT = "id:synthetic.detail_edit:root";

async function openDetail() {
  return open(HARNESS, harnessOptions(detailEdit.messages, WORDS));
}

describe("xlarge catalog Detail in-place edit", () => {
  test("a flag row toggles and sends true or false", async () => {
    const app = await openDetail();
    expect(reportedErrors(app)).toEqual([]);

    await app.press(`${ROOT}:value:active`);
    await app.press(`${ROOT}:edit:active`);
    await app.press(`${ROOT}:save:active`);

    await app.press(`${ROOT}:value:archived`);
    await app.press(`${ROOT}:edit:archived`);
    await app.press(`${ROOT}:save:archived`);

    expect(sentActions(app)).toEqual([
      { name: "asset.update", sourceComponentId: "root", context: { id: "asset-1", version: 7, active: true } },
      { name: "asset.update", sourceComponentId: "root", context: { id: "asset-1", version: 7, archived: false } },
    ]);
    expect(reportedErrors(app)).toEqual([]);
  });

  test("a record row offers the rows under /<from> and sends the value key", async () => {
    const app = await openDetail();
    expect(reportedErrors(app)).toEqual([]);

    await app.press(`${ROOT}:value:owner`);
    await app.press(`${ROOT}:edit:owner:trigger`);
    expect(app.shows("text:Grace")).toBe(true);
    await app.press("text:Grace");
    await app.press(`${ROOT}:save:owner`);

    expect(sentActions(app)).toEqual([
      { name: "asset.update", sourceComponentId: "root", context: { id: "asset-1", version: 7, owner_id: "u2" } },
    ]);
    expect(reportedErrors(app)).toEqual([]);
  });

  test("a date row sends YYYY-MM-DD", async () => {
    const app = await openDetail();
    expect(reportedErrors(app)).toEqual([]);

    await app.press(`${ROOT}:value:bought`);
    await app.press(`${ROOT}:edit:bought:trigger`);
    await app.waitFor("label:2026-01-20");
    await app.press("label:2026-01-20");
    await app.press(`${ROOT}:save:bought`);

    expect(sentActions(app)).toEqual([
      { name: "asset.update", sourceComponentId: "root", context: { id: "asset-1", version: 7, bought: "2026-01-20" } },
    ]);
    expect(reportedErrors(app)).toEqual([]);
  });

  test("an emptied required text row shows the check and sends nothing", async () => {
    const app = await openDetail();
    expect(reportedErrors(app)).toEqual([]);

    await app.press(`${ROOT}:value:serial`);
    await app.clear(`${ROOT}:edit:serial`);
    await app.press(`${ROOT}:save:serial`);

    expect(app.shows(`${ROOT}:edit:serial:error`)).toBe(true);
    expect(app.texts()).toContain("Required");
    expect(sentActions(app)).toEqual([]);
    expect(reportedErrors(app)).toEqual([]);
  });

  test("a value left as it was sends nothing", async () => {
    const app = await openDetail();
    expect(reportedErrors(app)).toEqual([]);

    await app.press(`${ROOT}:value:note`);
    await app.press(`${ROOT}:save:note`);
    await app.press(`${ROOT}:value:amount`);
    await app.press(`${ROOT}:save:amount`);

    expect(sentActions(app)).toEqual([]);
    expect(reportedErrors(app)).toEqual([]);
  });
});
