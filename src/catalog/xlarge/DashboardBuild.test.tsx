import { describe, expect, open, test } from "nsh/test";
import fixture from "../../../tests/fixtures/xlarge/dashboard-build-synthetic.json";
import {
  HARNESS,
  harnessOptions,
  refusedActions,
  reportedErrors,
  sentActions,
  surfaceMessages,
} from "./test_support";

const WORDS: Record<string, string> = {
  "dashboards.field.name": "Dashboard name",
  "dashboards.field.title": "Card title",
  "dashboards.field.kind": "Card kind",
  "dashboards.field.formula": "Formula",
  "dashboards.field.action": "Action",
  "dashboards.field.measure": "Measure",
  "dashboards.field.by": "By",
  "dashboards.field.columns": "Columns",
  "dashboards.action.add": "Add card",
  "dashboards.action.save": "Save dashboard",
  "dashboards.kind.number": "Number",
  "dashboards.kind.chart": "Chart",
  "dashboards.kind.list": "List",
  "dashboards.kind.formula": "Formula kind",
};

const PREFIX = "id:synthetic.dashboard.build:root:build";

function builderMessages(surfaceId: string, build?: string): unknown[] {
  const node: Record<string, unknown> = {
    id: "root",
    component: "Table",
    rows: { "@path": "/deals" },
    columns: [{ field: "title", label: "col.title" }],
  };
  if (build !== undefined) {
    node["build"] = build;
  }
  return surfaceMessages(surfaceId, [node], { deals: [] });
}

describe("xlarge Table dashboard builder", () => {
  test("no builder without build or with another value", async () => {
    const none = await open(HARNESS, harnessOptions(builderMessages("s_build_none"), WORDS));
    expect(none.shows("id:s_build_none:root:build")).toBe(false);
    const other = await open(
      HARNESS,
      harnessOptions(builderMessages("s_build_other", "dashboards.other"), WORDS),
    );
    expect(other.shows("id:s_build_other:root:build")).toBe(false);
  });

  test("add then save sends the cards and follows shell.boards", async () => {
    const app = await open(HARNESS, harnessOptions(fixture.messages, WORDS));
    expect(reportedErrors(app)).toEqual([]);
    await app.type(`${PREFIX}:name`, " Q4 plan ");
    await app.type(`${PREFIX}:title`, " Revenue ");
    await app.type(`${PREFIX}:formula`, " 1 + 1 ");
    await app.type(`${PREFIX}:action`, " reports.open ");
    await app.clear(`${PREFIX}:measure`);
    await app.type(`${PREFIX}:measure`, " sum ");
    await app.type(`${PREFIX}:by`, " region ");
    await app.type(`${PREFIX}:columns`, " north, , south ");
    await app.press(`${PREFIX}:add`);
    expect(app.value(`${PREFIX}:title`)).toBe("");
    expect(app.value(`${PREFIX}:formula`)).toBe("");
    expect(app.shows(`${PREFIX}:card:0`)).toBe(true);
    expect(app.shows("text:Revenue")).toBe(true);

    await app.press(`${PREFIX}:kind:formula`);
    await app.clear(`${PREFIX}:by`);
    await app.clear(`${PREFIX}:columns`);
    await app.type(`${PREFIX}:title`, " Share ");
    await app.type(`${PREFIX}:formula`, " a / b ");
    await app.press(`${PREFIX}:add`);
    expect(app.shows(`${PREFIX}:card:1`)).toBe(true);
    expect(app.shows("text:Share")).toBe(true);

    await app.press(`${PREFIX}:save`);
    expect(sentActions(app)).toEqual([
      {
        name: "dashboards.save",
        sourceComponentId: "root",
        context: {
          name: "Q4 plan",
          cards: [
            {
              kind: "number",
              title: "Revenue",
              action: "reports.open",
              measure: "sum",
              by: "region",
              columns: ["north", "south"],
            },
            {
              kind: "formula",
              title: "Share",
              action: "",
              measure: "count",
              formula: "a / b",
            },
          ],
        },
      },
      { name: "screen:shell.boards", sourceComponentId: "root", context: {} },
    ]);
    expect(app.shows(`${PREFIX}:card:0`)).toBe(false);
  });

  test("the card list clears only after an accepted send", async () => {
    const refused = await open(
      HARNESS,
      harnessOptions(fixture.messages, WORDS, { refuseActions: ["dashboards.save"] }),
    );
    await refused.type(`${PREFIX}:title`, "Revenue");
    await refused.press(`${PREFIX}:add`);
    await refused.press(`${PREFIX}:save`);
    expect(refusedActions(refused)).toEqual([
      {
        name: "dashboards.save",
        sourceComponentId: "root",
        context: {
          name: "",
          cards: [{ kind: "number", title: "Revenue", action: "", measure: "count" }],
        },
      },
    ]);
    expect(sentActions(refused)).toEqual([]);
    expect(refused.shows(`${PREFIX}:card:0`)).toBe(true);

    const accepted = await open(HARNESS, harnessOptions(fixture.messages, WORDS));
    await accepted.type(`${PREFIX}:title`, "Revenue");
    await accepted.press(`${PREFIX}:add`);
    expect(accepted.shows(`${PREFIX}:card:0`)).toBe(true);
    await accepted.press(`${PREFIX}:save`);
    expect(accepted.shows(`${PREFIX}:card:0`)).toBe(false);
  });

  test("every box and button has its accessible name", async () => {
    const app = await open(HARNESS, harnessOptions(fixture.messages, WORDS));
    for (const name of ["name", "title", "kind", "formula", "action", "measure", "by", "columns"]) {
      expect(app.shows(`label:${WORDS[`dashboards.field.${name}`]}`)).toBe(true);
    }
    for (const kind of ["number", "chart", "list", "formula"]) {
      expect(app.shows(`label:${WORDS[`dashboards.kind.${kind}`]}`)).toBe(true);
    }
    expect(app.shows(`label:${WORDS["dashboards.action.add"]}`)).toBe(true);
    expect(app.shows(`label:${WORDS["dashboards.action.save"]}`)).toBe(true);
  });
});
