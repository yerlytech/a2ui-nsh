import { describe, expect, test } from "nsh/test";
import { buildDashboardCard } from "./dashboard_build";

describe("buildDashboardCard", () => {
  test("a formula card drops action and forces the count measure", () => {
    expect(
      buildDashboardCard({
        kind: "formula",
        title: " Share ",
        formula: " a / b ",
        action: "should.drop",
        measure: "avg",
      }),
    ).toEqual({
      kind: "formula",
      title: "Share",
      action: "",
      measure: "count",
      formula: "a / b",
    });
  });

  test("empty by and columns are omitted", () => {
    expect(
      buildDashboardCard({ kind: "number", title: "Revenue", by: "  ", columns: " , , " }),
    ).toEqual({ kind: "number", title: "Revenue", action: "", measure: "count" });
  });

  test("columns are trimmed and empty names dropped", () => {
    expect(
      buildDashboardCard({ kind: "chart", columns: " north, , south ,, west " }).columns,
    ).toEqual(["north", "south", "west"]);
  });

  test("measure defaults to count", () => {
    expect(buildDashboardCard({ kind: "list", measure: "   " }).measure).toBe("count");
    expect(buildDashboardCard({ kind: "list" }).measure).toBe("count");
  });
});
