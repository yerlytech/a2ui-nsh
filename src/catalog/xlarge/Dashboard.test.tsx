import { describe, expect, open, test } from "nsh/test";
import fixture from "../../../tests/fixtures/xlarge-shell-board-synthetic.json";
import {
  HARNESS,
  harnessOptions,
  reportedErrors,
  sentActions,
  surfaceMessages,
} from "./test_support";

const WORDS = {
  "sales.overview": "Sales overview",
  "dashboards.drop": "Drop dashboard",
  "dashboards.empty": "No cards yet",
  "dashboards.refused": "Not available",
};

function dashboardMessages(
  surfaceId: string,
  cards: readonly unknown[],
  board: Record<string, unknown> = { id: "dash-1", version: 3, name: "Overview", ready: false },
): unknown[] {
  return surfaceMessages(
    surfaceId,
    [{
      id: "root",
      component: "Table",
      rows: { "@path": "/board/cards" },
      cards: { "@path": "/board/cards" },
      board: { "@path": "/board" },
    }],
    { board: { ...board, cards } },
  );
}

describe("xlarge Table dashboard cards", () => {
  test("a money number card is drawn from whole kurus", async () => {
    const app = await open(HARNESS, harnessOptions(fixture.messages, WORDS));
    expect(reportedErrors(app)).toEqual([]);
    expect(app.texts()).toContain("Sales overview");
    expect(app.texts()).toContain("1,250.00");
    expect(app.texts()).not.toContain("125000");
  });

  test("a nought count is drawn as Metric draws it", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        dashboardMessages("s_zero", [{ id: "open", kind: "number", title: "Open", value: "0", format: "count" }]),
        WORDS,
      ),
    );
    expect(app.texts()).toContain("0");
    expect(app.shows("id:s_zero:root:dashboard:card:open:value")).toBe(true);
  });

  test("money chart points are given to Chart in major units", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        dashboardMessages("s_chart", [{
          id: "trend",
          kind: "chart",
          title: "Trend",
          format: "money",
          points: [{ label: "Before", value: "100000" }, { label: "Now", value: "125000" }],
        }]),
        WORDS,
      ),
    );
    expect(reportedErrors(app)).toEqual([]);
    expect(app.shows("id:s_chart:root:dashboard:card:trend:chart:point:at:0:Before")).toBe(true);
    expect(app.texts()).toContain("1,000.00");
    expect(app.texts()).toContain("1,250.00");
    expect(app.texts()).not.toContain("100000");
  });

  test("a list card draws its rows", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        dashboardMessages("s_list", [{
          id: "tasks",
          kind: "list",
          title: "Tasks",
          rows: ["Call Ayse", { label: "Owner", value: "Ayse" }],
        }]),
        WORDS,
      ),
    );
    expect(app.texts()).toContain("Call Ayse");
    expect(app.texts()).toContain("Owner: Ayse");
  });

  test("a refused card says so instead of drawing its value", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        dashboardMessages("s_refused", [{ id: "private", kind: "number", title: "Private", value: "9", refused: true }]),
        WORDS,
      ),
    );
    expect(app.texts()).toContain("Not available");
    expect(app.texts()).not.toContain("9");
    expect(app.shows("id:s_refused:root:dashboard:card:private:refused")).toBe(true);
  });

  test("no cards says dashboards.empty without the Table empty state", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(dashboardMessages("s_empty", [], { name: "Overview", ready: true }), WORDS),
    );
    expect(app.texts()).toContain("No cards yet");
    expect(app.shows("id:s_empty:root:dashboard:empty")).toBe(true);
    expect(app.shows("id:s_empty:root:empty")).toBe(false);
  });

  test("drop needs an id and not-ready board, then sends drop and follows shell.boards", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(dashboardMessages("s_drop", []), WORDS),
    );
    expect(app.shows("label:Drop dashboard")).toBe(true);
    await app.press("label:Drop dashboard");
    expect(sentActions(app)).toEqual([
      { name: "dashboards.drop", sourceComponentId: "root", context: { id: "dash-1", version: 3 } },
      { name: "screen:shell.boards", sourceComponentId: "root", context: {} },
    ]);

    await app.host.send("a2ui.message", {
      version: "1.0",
      updateDataModel: { surfaceId: "s_drop", path: "/board/ready", value: true },
    });
    expect(app.shows("id:s_drop:root:dashboard:drop")).toBe(false);
    await app.host.send("a2ui.message", {
      version: "1.0",
      updateDataModel: { surfaceId: "s_drop", path: "/board", value: { name: "Overview", ready: false, cards: [] } },
    });
    expect(app.shows("id:s_drop:root:dashboard:drop")).toBe(false);
  });
});
