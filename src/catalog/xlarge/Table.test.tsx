import { describe, expect, open, test } from "nsh/test";
import captured from "../../../tests/fixtures/xlarge/crm-deals.json";
import {
  HARNESS,
  announced,
  harnessOptions,
  reportedErrors,
  sentActions,
  surfaceMessages,
} from "./test_support";

const COLUMNS = [
  { field: "title", label: "col.title", grow: true },
  { field: "state", label: "col.state", enumPrefix: "state." },
  { field: "amount", label: "col.amount", format: "money" },
  { field: "on", label: "col.on", format: "date" },
];

const WORDS = {
  "col.title": "Title",
  "col.state": "State",
  "col.amount": "Amount",
  "col.on": "On",
  "state.won": "Won",
  "list.title": "Deals list",
};

const ROWS = [
  { id: "r1", title: "First", state: "won", amount: "1200.5", on: "2026-01-02T10:00:00Z" },
  { id: "r2", title: "Second", state: "won", amount: "7", on: null },
];

describe("xlarge catalog Table", () => {
  test("draws headers and formatted rows bound by @path, and follows data updates", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages(
          "s_tbl",
          [{ id: "root", component: "Table", title: "list.title", columns: COLUMNS, rows: { "@path": "/rows" } }],
          { rows: ROWS },
        ),
        WORDS,
      ),
    );
    expect(reportedErrors(app)).toEqual([]);
    expect(app.texts()).toEqual([
      "Deals list",
      "Title", "State", "Amount", "On",
      "First", "Won", "1,200.50", "2026-01-02",
      "Second", "Won", "7.00", "",
    ]);
    // Without rowAction a row is not a button.
    expect(app.shows("label:First")).toBe(false);
    expect(app.shows("id:s_tbl:root:search")).toBe(false);
    expect(app.shows("id:s_tbl:root:more")).toBe(false);

    await app.host.send("a2ui.message", {
      version: "1.0",
      updateDataModel: { surfaceId: "s_tbl", path: "/rows", value: [] },
    });
    expect(app.texts()).not.toContain("First");
    expect(app.shows("id:s_tbl:root:empty")).toBe(true);
  });

  test("draws a column's range, unit, below line and tones", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages(
          "s_tbl_props",
          [
            {
              id: "root",
              component: "Table",
              columns: [
                { field: "parameter", label: "col.parameter", below: "methodCode", grow: true },
                { field: "value", label: "col.value", format: "decimal", unitField: "unit" },
                { field: "minValue", label: "col.limits", format: "range", until: "maxValue", unitField: "unit" },
                {
                  field: "verdict",
                  label: "col.verdict",
                  enumPrefix: "verdict.",
                  tones: { in_spec: "success", out_of_spec: "danger" },
                },
              ],
              rows: { "@path": "/rows" },
            },
          ],
          {
            rows: [
              {
                id: "r1",
                parameter: "Conductivity",
                methodCode: "COND",
                value: "7.2",
                unit: "kg",
                minValue: "0",
                maxValue: "12.5",
                verdict: "out_of_spec",
              },
              { id: "r2", parameter: "", methodCode: "", value: null, unit: "kg", minValue: null, maxValue: null, verdict: null },
            ],
          },
        ),
        {
          "col.parameter": "Parameter",
          "col.value": "Value",
          "col.limits": "Limits",
          "col.verdict": "Verdict",
          "verdict.in_spec": "In spec",
          "verdict.out_of_spec": "Out of spec",
        },
      ),
    );
    expect(reportedErrors(app)).toEqual([]);
    expect(app.texts()).toEqual([
      "Parameter", "Value", "Limits", "Verdict",
      "Conductivity", "COND", "7.20 kg", "0.00 – 12.50 kg", "Out of spec",
      "", "", "", "",
    ]);
    expect(app.shows("id:s_tbl_props:root:below:id:r1:parameter")).toBe(true);
    expect(app.shows("id:s_tbl_props:root:below:id:r2:parameter")).toBe(false);
  });

  test("a list of codes under `enumPrefix` is translated entry by entry", async () => {
    // As xlarge's audit history sends it: `changed`, `format = "list"`, `enumPrefix = ""`.
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages(
          "s_tbl_list",
          [
            {
              id: "root",
              component: "Table",
              columns: [{ enumPrefix: "", field: "changed", format: "list", grow: true, label: "audit.field.changed" }],
              rows: { "@path": "/history" },
            },
          ],
          { history: [{ id: "h1", changed: ["field.amount", "field.stage"] }, { id: "h2", changed: [] }] },
        ),
        { "audit.field.changed": "Changed", "field.amount": "Amount", "field.stage": "Stage" },
      ),
    );
    expect(reportedErrors(app)).toEqual([]);
    expect(app.texts()).toEqual(["Changed", "Amount, Stage", ""]);
  });

  test("a row press sends rowAction (or rowOpens) with the row id", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages(
          "s_tbl_act",
          [{ id: "root", component: "Table", columns: COLUMNS, rows: { "@path": "/rows" }, rowOpens: "screen:deal" }],
          { rows: ROWS },
        ),
        WORDS,
      ),
    );
    await app.press("label:Second");
    await app.press("id:s_tbl_act:root:row:id:r1");
    expect(sentActions(app)).toEqual([
      { name: "screen:deal", sourceComponentId: "root", context: { id: "r2" } },
      { name: "screen:deal", sourceComponentId: "root", context: { id: "r1" } },
    ]);
  });

  test("search sends searchAction with searchInput and the trimmed query; an empty query is left out", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("s_tbl_search", [
          {
            id: "root",
            component: "Table",
            columns: COLUMNS,
            rows: { "@path": "/rows" },
            search: true,
            searchAction: "deals.list",
            searchInput: { limit: 20 },
          },
        ]),
      ),
    );
    await app.type("id:s_tbl_search:root:search", "  acme  \n");
    await app.clear("id:s_tbl_search:root:search");
    await app.type("id:s_tbl_search:root:search", "\n");
    expect(sentActions(app)).toEqual([
      { name: "deals.list", sourceComponentId: "root", context: { limit: 20, query: "acme" } },
      { name: "deals.list", sourceComponentId: "root", context: { limit: 20 } },
    ]);
  });

  test("the captured table asks for pages, appends answer rows, announces them and hides More at the end", async () => {
    const app = await open(HARNESS, harnessOptions([...captured.messages], WORDS));
    await app.host.send("a2ui.message", {
      version: "1.0",
      updateDataModel: {
        surfaceId: "crm.deals",
        path: "/deals",
        value: [{ id: "d1", title: "First page" }],
      },
    });
    expect(app.shows("id:crm.deals:table:more")).toBe(true);

    await app.press("label:More");
    expect(sentActions(app)).toEqual([
      { name: "crm.deals", sourceComponentId: "table", context: { limit: 50 } },
    ]);
    await app.host.send("a2ui.answer", {
      rows: [{ id: "d2", title: "Second page" }],
      nextCursor: "cursor-2",
    });
    expect(app.texts()).toContain("First page");
    expect(app.texts()).toContain("Second page");
    expect(announced(app)).toEqual(["1 rows added"]);
    expect(reportedErrors(app)).toEqual([]);

    await app.press("id:crm.deals:table:more");
    expect(sentActions(app)[1]).toEqual({
      name: "crm.deals",
      sourceComponentId: "table",
      context: { limit: 50, cursor: "cursor-2" },
    });
    await app.host.send("a2ui.answer", { rows: [{ id: "d3", title: "Last page" }] });
    expect(app.texts()).toContain("Last page");
    expect(app.shows("id:crm.deals:table:more")).toBe(false);
    expect(announced(app)).toEqual(["1 rows added", "1 rows added"]);
  });

  test("a new search drops appended pages and restarts the captured table without a cursor", async () => {
    const app = await open(HARNESS, harnessOptions([...captured.messages], WORDS));
    await app.press("id:crm.deals:table:more");
    await app.host.send("a2ui.answer", {
      rows: [{ id: "d2", title: "Second page" }],
      nextCursor: "cursor-2",
    });
    expect(app.texts()).toContain("Second page");

    await app.type("id:crm.deals:table:search", "acme\n");
    expect(app.texts()).not.toContain("Second page");
    expect(app.shows("id:crm.deals:table:more")).toBe(true);
    await app.press("id:crm.deals:table:more");
    expect(sentActions(app).map((action) => action.context)).toEqual([
      { limit: 50 },
      { limit: 50, query: "acme" },
      { limit: 50 },
    ]);
  });
});
