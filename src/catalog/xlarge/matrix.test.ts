import { describe, expect, test } from "nsh/test";
import { matrixCells, matrixGrid } from "./matrix";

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

describe("xlarge Form matrix axes", () => {
  test("reads both axes and drops entries without an id or a text label", () => {
    const grid = matrixGrid({
      rows: {
        name: "Size",
        values: [
          { id: "s", label: "Small" },
          { id: "", label: "Empty id" },
          { id: "m" },
          { id: 7, label: "Number id" },
          "not an entry",
        ],
      },
      columns: { name: "Colour", values: [{ id: "red", label: "Red" }] },
    });
    expect(grid).toEqual({
      rows: { name: "Size", values: [{ id: "s", label: "Small" }] },
      columns: { name: "Colour", values: [{ id: "red", label: "Red" }] },
    });
  });

  test("an axis with no usable values, or a missing axis, draws no grid", () => {
    expect(matrixGrid({ rows: { name: "Size", values: [] }, columns: ANSWER.columns })).toBe(
      undefined,
    );
    expect(
      matrixGrid({
        rows: { name: "Size", values: [{ id: "", label: "No id" }] },
        columns: ANSWER.columns,
      }),
    ).toBe(undefined);
    expect(matrixGrid({ rows: ANSWER.rows })).toBe(undefined);
    expect(matrixGrid(null)).toBe(undefined);
  });
});

describe("xlarge Form matrix cells", () => {
  test("keeps trimmed quantities in row then column order", () => {
    const grid = matrixGrid(ANSWER);
    expect(grid).not.toBe(undefined);
    if (grid === undefined) {
      return;
    }
    expect(
      matrixCells(grid, {
        m: { red: " 2 ", blue: "0" },
        s: { red: "", blue: "3" },
      }),
    ).toEqual([
      { values: ["s", "blue"], qty: "3" },
      { values: ["m", "red"], qty: "2" },
    ]);
  });

  test("a zero with decimals is a quantity, not the empty cell", () => {
    const grid = matrixGrid(ANSWER);
    if (grid === undefined) {
      return;
    }
    expect(matrixCells(grid, { s: { red: "0.00" } })).toEqual([
      { values: ["s", "red"], qty: "0.00" },
    ]);
  });

  test("a missing grid has no cells", () => {
    expect(matrixCells(undefined, { s: { red: "1" } })).toEqual([]);
  });
});
