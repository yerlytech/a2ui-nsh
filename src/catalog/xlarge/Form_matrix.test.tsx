// One rule per test for the xlarge `Form` matrix (xlarge spec 187). The
// fixture is synthetic: no captured xlarge screen uses `matrix` or
// `matrixField` (the catalog defines both; the captures only carry a data
// field named `matrix`).

import { describe, expect, open, test } from "nsh/test";
import fixture from "../../../tests/fixtures/xlarge/form-matrix-synthetic.json";
import {
  HARNESS,
  harnessOptions,
  reportedErrors,
  sentActions,
  surfaceMessages,
} from "./test_support";

const MESSAGES: unknown[] = [...fixture.messages];
const MANUAL = { manualTimers: true };
const SURFACE = "synthetic.form_matrix";
const PRODUCT = `id:${SURFACE}:product`;
const SUBMIT = `id:${SURFACE}:root:submit`;
const GRID = `id:${SURFACE}:root:matrix`;
const FAILED = `id:${SURFACE}:root:matrix:failed`;
const cell = (row: string, column: string): string =>
  `id:${SURFACE}:root:matrix:cell:${row}:${column}`;

const WORDS = {
  "stock.field.product": "Product",
  "stock.field.note": "Note",
  "action.save": "Save",
  "matrix.failed": "Could not read the quantities",
};

const ANSWER = {
  rows: {
    name: "Size",
    values: [
      { id: "s", label: "Small" },
      { id: "m", label: "Medium" },
    ],
  },
  columns: {
    name: "Colour",
    values: [
      { id: "red", label: "Red" },
      { id: "blue", label: "Blue" },
    ],
  },
};

function matrixApp(extra: Record<string, unknown> = {}) {
  return open(HARNESS, harnessOptions(MESSAGES, WORDS, { ...MANUAL, ...extra }));
}

async function showGrid(app: Awaited<ReturnType<typeof matrixApp>>): Promise<void> {
  await app.type(PRODUCT, "P-1");
  await app.host.send("a2ui.advance", 300);
  await app.host.send("a2ui.answer", ANSWER);
}

describe("xlarge catalog Form matrix", () => {
  test("the grid appears only after the pause and the matrix answer", async () => {
    const app = await matrixApp();
    expect(reportedErrors(app)).toEqual([]);
    expect(app.shows(GRID)).toBe(false);

    await app.type(PRODUCT, "P-1");
    await app.host.send("a2ui.advance", 299);
    expect(sentActions(app)).toEqual([]);
    expect(app.shows(GRID)).toBe(false);

    await app.host.send("a2ui.advance", 1);
    expect(sentActions(app)).toEqual([
      { name: "stock.matrix", sourceComponentId: "root", context: { product: "P-1" } },
    ]);
    expect(app.shows(GRID)).toBe(false);

    await app.host.send("a2ui.answer", ANSWER);
    expect(app.shows(GRID)).toBe(true);
    expect(app.texts()).toContain("Size");
    expect(app.texts()).toContain("Red");
    expect(app.texts()).toContain("Small");
    expect(app.texts()).toContain("Medium");
  });

  test("malformed axes draw nothing", async () => {
    const app = await matrixApp();
    await app.type(PRODUCT, "P-1");
    await app.host.send("a2ui.advance", 300);
    await app.host.send("a2ui.answer", {
      rows: { name: "Size", values: [{ id: "", label: "No id" }] },
      columns: ANSWER.columns,
    });
    expect(app.shows(GRID)).toBe(false);
    expect(reportedErrors(app)).toEqual([]);
  });

  test("empty and zero cells are not sent, and quantities stay text", async () => {
    const app = await matrixApp();
    await showGrid(app);
    await app.type(cell("s", "red"), " 2 ");
    await app.type(cell("s", "blue"), "0");
    await app.type(cell("m", "blue"), "3");
    await app.press(SUBMIT);
    expect(sentActions(app)).toEqual([
      { name: "stock.matrix", sourceComponentId: "root", context: { product: "P-1" } },
      {
        name: "stock.adjust",
        sourceComponentId: "root",
        context: {
          product: "P-1",
          cells: [
            { values: ["s", "red"], qty: "2" },
            { values: ["m", "blue"], qty: "3" },
          ],
        },
      },
    ]);
  });

  test("a product change clears the grid and the typed quantities", async () => {
    const app = await matrixApp();
    await showGrid(app);
    await app.type(cell("s", "red"), "4");
    await app.type(PRODUCT, "P-2");
    expect(app.shows(GRID)).toBe(false);

    await app.host.send("a2ui.advance", 300);
    await app.host.send("a2ui.answer", ANSWER);
    expect(app.shows(GRID)).toBe(true);
    expect(app.value(cell("s", "red"))).toBe("");
  });

  test("a form without matrix sends exactly the context it sent before", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("s_form_plain", [
          { id: "root", component: "Form", submit: "save", submitLabel: "Save", children: ["product"] },
          { id: "product", component: "Field", field: "product", input: "text", label: "stock.field.product" },
        ]),
        WORDS,
      ),
    );
    await app.type("id:s_form_plain:product", "P-1");
    await app.press("id:s_form_plain:root:submit");
    expect(sentActions(app)).toEqual([
      { name: "save", sourceComponentId: "root", context: { product: "P-1" } },
    ]);
  });

  test("the cell inputs take typing and are named by both labels", async () => {
    const app = await matrixApp();
    await showGrid(app);
    expect(app.accessibility(cell("s", "red"))?.name).toBe("Small Red");
    expect(app.accessibility(cell("m", "blue"))?.name).toBe("Medium Blue");
    await app.type(cell("s", "red"), "5");
    expect(app.value(cell("s", "red"))).toBe("5");
  });

  test("a refused matrix ask says so and draws no grid", async () => {
    const app = await matrixApp({ refuseActions: ["stock.matrix"] });
    await app.type(PRODUCT, "P-1");
    await app.host.send("a2ui.advance", 300);
    expect(app.shows(FAILED)).toBe(true);
    expect(app.texts()).toContain("Could not read the quantities");
    expect(app.shows(GRID)).toBe(false);
  });
});
