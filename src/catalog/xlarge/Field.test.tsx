import { describe, expect, open, test } from "nsh/test";
import {
  HARNESS,
  harnessOptions,
  reportedErrors,
  sentActions,
  surfaceMessages,
} from "./test_support";

const WORDS = {
  "f.name": "Name",
  "f.amount": "Amount",
  "f.due": "Due",
  "f.state": "State",
  "f.owner": "Owner",
  "f.bilingual": "Bilingual",
  "f.members": "Members",
  "f.note": "Note",
  "f.at": "At",
  "ex.name": "e.g. Forklift fleet",
  "st.open": "Open",
  "st.closed": "Closed",
};

function fieldForm(surfaceId: string, fields: Record<string, unknown>[], data: Record<string, unknown> = {}) {
  return surfaceMessages(
    surfaceId,
    [
      { id: "root", component: "Form", submit: "save", submitLabel: "Save", children: fields.map((f) => f["id"]) },
      ...fields,
    ],
    data,
  );
}

describe("xlarge catalog Field", () => {
  test("text, number (money), note and datetime inputs type into the form's draft", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        fieldForm("s_fld", [
          { id: "name", component: "Field", field: "name", input: "text", label: "f.name", example: "ex.name" },
          { id: "amount", component: "Field", field: "amount", input: "money", label: "f.amount" },
          { id: "note", component: "Field", field: "note", input: "note", label: "f.note" },
          { id: "at", component: "Field", field: "at", input: "datetime", label: "f.at" },
        ]),
        WORDS,
      ),
    );
    expect(reportedErrors(app)).toEqual([]);
    expect(app.texts()).toEqual(["Name", "Amount", "Note", "At", "Save"]);
    expect(app.shows("label:Name")).toBe(true);

    await app.type("text:e.g. Forklift fleet", "Fleet");
    await app.type("id:s_fld:amount", "1250.75");
    await app.type("id:s_fld:note", "line one");
    await app.type("text:YYYY-MM-DDTHH:MM", "2026-12-01T09:30");
    expect(app.value("id:s_fld:name")).toBe("Fleet");
    expect(app.value("id:s_fld:amount")).toBe("1250.75");

    await app.press("id:s_fld:root:submit");
    expect(sentActions(app)).toEqual([
      {
        name: "save",
        sourceComponentId: "root",
        // An amount goes out as the string typed, never a float.
        context: { name: "Fleet", amount: "1250.75", note: "line one", at: "2026-12-01T09:30" },
      },
    ]);
  });

  test("choice translates options through optionPrefix and starts at its default", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        fieldForm("s_fld_choice", [
          {
            id: "state",
            component: "Field",
            field: "state",
            input: "choice",
            label: "f.state",
            options: ["open", "closed"],
            optionPrefix: "st.",
            default: "open",
          },
        ]),
        WORDS,
      ),
    );
    expect(app.texts()).toContain("Open");
    await app.press("id:s_fld_choice:state:trigger");
    await app.press("text:Closed");
    await app.press("id:s_fld_choice:root:submit");
    expect(sentActions(app)).toEqual([
      { name: "save", sourceComponentId: "root", context: { state: "closed" } },
    ]);
  });

  test("record options come from the rows under /<from> and follow data updates", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        fieldForm(
          "s_fld_rec",
          [
            {
              id: "owner",
              component: "Field",
              field: "owner",
              input: "record",
              label: "f.owner",
              from: "users.list",
              value: "id",
              show: "name",
            },
          ],
          { "users.list": [{ id: "u1", name: "Ada" }] },
        ),
        WORDS,
      ),
    );
    await app.host.send("a2ui.message", {
      version: "1.0",
      updateDataModel: {
        surfaceId: "s_fld_rec",
        path: "/users.list",
        value: [
          { id: "u1", name: "Ada" },
          { id: "u2", name: "Grace" },
        ],
      },
    });
    await app.press("id:s_fld_rec:owner:trigger");
    await app.press("text:Grace");
    expect(app.texts()).toContain("Grace");
    await app.press("id:s_fld_rec:root:submit");
    expect(sentActions(app)).toEqual([
      { name: "save", sourceComponentId: "root", context: { owner: "u2" } },
    ]);
  });

  test("a date field shows its default day and sends it", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        fieldForm(
          "s_fld_date",
          [{ id: "due", component: "Field", field: "due", input: "date", label: "f.due", default: { "@path": "/today" } }],
          { today: "2026-11-23" },
        ),
        WORDS,
      ),
    );
    expect(app.shows("id:s_fld_date:due:trigger")).toBe(true);
    expect(app.texts()).toContain("2026-11-23");
    await app.press("id:s_fld_date:root:submit");
    expect(sentActions(app)).toEqual([
      { name: "save", sourceComponentId: "root", context: { due: "2026-11-23" } },
    ]);
  });

  test("an unknown input draws as text; a field outside a form still takes typing", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("s_fld_alone", [
          { id: "root", component: "Card", children: ["code"] },
          { id: "code", component: "Field", field: "code", input: "barcode", label: "f.name" },
        ]),
        WORDS,
      ),
    );
    expect(reportedErrors(app)).toEqual([]);
    await app.type("id:s_fld_alone:code", "ABC-1");
    expect(app.value("id:s_fld_alone:code")).toBe("ABC-1");
  });

  test("a flag toggles and its draft value is a boolean", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        fieldForm("s_fld_flag", [
          { id: "bilingual", component: "Field", field: "bilingual", input: "flag", label: "f.bilingual" },
        ]),
        WORDS,
      ),
    );
    expect(reportedErrors(app)).toEqual([]);
    expect(app.accessibility("role:checkbox[Bilingual]")?.checked).toBe("false");

    await app.press("id:s_fld_flag:bilingual");
    expect(app.accessibility("role:checkbox[Bilingual]")?.checked).toBe("true");
    await app.press("id:s_fld_flag:root:submit");
    expect(sentActions(app)).toEqual([
      { name: "save", sourceComponentId: "root", context: { bilingual: true } },
    ]);

    // Toggling back off sends false, not a string and not nothing.
    await app.press("id:s_fld_flag:bilingual");
    await app.press("id:s_fld_flag:bilingual");
    await app.press("id:s_fld_flag:root:submit");
    expect(sentActions(app)).toEqual([
      { name: "save", sourceComponentId: "root", context: { bilingual: true } },
      { name: "save", sourceComponentId: "root", context: { bilingual: false } },
    ]);
  });

  test("a flag honours its default", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        fieldForm("s_fld_flag_default", [
          {
            id: "bilingual",
            component: "Field",
            field: "bilingual",
            input: "flag",
            label: "f.bilingual",
            default: true,
          },
        ]),
        WORDS,
      ),
    );
    expect(app.accessibility("role:checkbox[Bilingual]")?.checked).toBe("true");
    await app.press("id:s_fld_flag_default:root:submit");
    expect(sentActions(app)).toEqual([
      { name: "save", sourceComponentId: "root", context: { bilingual: true } },
    ]);
  });

  test("records lists the rows under /<from>", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        fieldForm(
          "s_fld_records",
          [
            {
              id: "members",
              component: "Field",
              field: "members",
              input: "records",
              label: "f.members",
              from: "users.list",
              value: "id",
              show: "name",
            },
          ],
          {
            "users.list": [
              { id: "u1", name: "Ada" },
              { id: "u2", name: "Grace" },
              { id: "u3", name: "Lin" },
            ],
          },
        ),
        WORDS,
      ),
    );
    expect(reportedErrors(app)).toEqual([]);
    expect(app.shows("role:checkbox[Ada]")).toBe(true);
    expect(app.shows("role:checkbox[Grace]")).toBe(true);
    expect(app.shows("role:checkbox[Lin]")).toBe(true);
    expect(app.accessibility("role:checkbox[Ada]")?.label).toBe("Ada");
  });

  test("records sends the chosen value keys in row order", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        fieldForm(
          "s_fld_records_order",
          [
            {
              id: "members",
              component: "Field",
              field: "members",
              input: "records",
              label: "f.members",
              from: "users.list",
              value: "id",
              show: "name",
            },
          ],
          {
            "users.list": [
              { id: "u1", name: "Ada" },
              { id: "u2", name: "Grace" },
              { id: "u3", name: "Lin" },
            ],
          },
        ),
        WORDS,
      ),
    );
    // Chosen last first: xlarge's multi-select sends the rows' order.
    await app.press("id:s_fld_records_order:members:option:u3");
    await app.press("id:s_fld_records_order:members:option:u1");
    await app.press("id:s_fld_records_order:root:submit");
    expect(sentActions(app)).toEqual([
      { name: "save", sourceComponentId: "root", context: { members: ["u1", "u3"] } },
    ]);
  });

  test("the flag and each record row have an accessible name", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        fieldForm(
          "s_fld_names",
          [
            { id: "bilingual", component: "Field", field: "bilingual", input: "flag", label: "f.bilingual" },
            {
              id: "members",
              component: "Field",
              field: "members",
              input: "records",
              label: "f.members",
              from: "users.list",
              value: "id",
              show: "name",
            },
          ],
          { "users.list": [{ id: "u1", name: "Ada" }] },
        ),
        WORDS,
      ),
    );
    expect(app.accessibility("role:checkbox[Bilingual]")?.name).toBe("Bilingual");
    expect(app.accessibility("role:checkbox[Ada]")?.name).toBe("Ada");
    expect(app.accessibility("id:s_fld_names:members:group")?.name).toBe("Members");
  });
});
