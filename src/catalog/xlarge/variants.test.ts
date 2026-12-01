import { describe, expect, test } from "nsh/test";
import {
  applyVariantPick,
  variantAnswer,
  variantRefusalChoices,
  variantRows,
} from "./variants";

const RED = { code: "P-1-R", label: "Red" };
const BLUE = { code: "P-1-B", label: "Blue" };
const ROWS = [RED, BLUE];

describe("xlarge Form variant rows", () => {
  test("a list keeps rows in order and drops rows missing a code or label", () => {
    const raw = [
      { code: "A", label: "Alpha" },
      { code: "", label: "No code" },
      { code: "B" },
      { code: 7, label: "Number code" },
      { code: "C", label: " " },
      "not a row",
      { code: "D", label: "Delta" },
    ];
    expect(variantRows(raw)).toEqual([
      { code: "A", label: "Alpha" },
      { code: "D", label: "Delta" },
    ]);
  });

  test("JSON text of a list reads the same rows; other text is no rows", () => {
    expect(variantRows(JSON.stringify(ROWS))).toEqual(ROWS);
    expect(variantRows("not json")).toEqual([]);
    expect(variantRows({ code: "A", label: "Alpha" })).toEqual([]);
  });
});

describe("xlarge Form variant answer", () => {
  test("direct true says no picker, even when rows are also sent", () => {
    expect(variantAnswer({ direct: true, variants: ROWS })).toEqual({
      direct: true,
      rows: [],
    });
  });

  test("otherwise the variants rows are offered, malformed ones dropped", () => {
    expect(
      variantAnswer({
        variants: [...ROWS, { code: "", label: "No code" }, { code: "X" }],
      }),
    ).toEqual({ direct: false, rows: ROWS });
    expect(variantAnswer(null)).toBe(undefined);
  });
});

describe("xlarge Form variant refusal", () => {
  test("only the named refusal code offers its choices list", () => {
    const refusal = { code: "till.variant_needed", params: { choices: ROWS } };
    expect(variantRefusalChoices(refusal, "till.variant_needed")).toEqual(ROWS);
    expect(variantRefusalChoices(refusal, "other")).toBe(undefined);
    expect(variantRefusalChoices(refusal, undefined)).toBe(undefined);
  });

  test("choices may be the JSON text of a list", () => {
    expect(
      variantRefusalChoices(
        { code: "till.variant_needed", params: { choices: JSON.stringify(ROWS) } },
        "till.variant_needed",
      ),
    ).toEqual(ROWS);
  });

  test("a refusal without usable choices offers no rows", () => {
    expect(
      variantRefusalChoices({ code: "till.variant_needed", params: {} }, "till.variant_needed"),
    ).toEqual([]);
  });
});

describe("xlarge Form variant submit values", () => {
  test("a pick replaces the variant field and keeps the other values", () => {
    expect(applyVariantPick({ product: "P-1", qty: "2" }, "product", RED)).toEqual({
      product: "P-1-R",
      qty: "2",
    });
  });

  test("no pick leaves the values as they are", () => {
    const values = { product: "P-1" };
    expect(applyVariantPick(values, "product", undefined)).toBe(values);
  });
});
