/**
 * The dashboard a xlarge `Table` draws when `cards` is a data binding.
 * Number and formula values come from their text, with money converted from
 * whole kurus; chart points use the same exact conversion before the existing
 * Chart renderer draws them. Dropping a dashboard sends its identity and then
 * follows `screen:shell.boards`, without a confirmation step.
 */

import { Text, View, computed, type JSX } from "nsh";
import { Button } from "nsh/base";
import {
  unwrapBinding,
  type A2uiComponentProps,
} from "../../renderer/A2uiSurface";
import {
  BUTTON_CLASS,
  BUTTON_TEXT_CLASS,
  sendXlargeActionWithAfter,
} from "./ask";
import { createXlargeChart } from "./Chart";
import type { ResolvedXlargeOptions } from "./context";
import { formatKurus, metricText, tableRows } from "./model";

export interface XlargeDashboardProps {
  readonly table: A2uiComponentProps;
  readonly options: ResolvedXlargeOptions;
  readonly cards: () => unknown;
  readonly board: () => unknown;
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function text(value: unknown): string {
  return typeof value === "string" || typeof value === "number" || typeof value === "bigint"
    ? String(value)
    : "";
}

function translated(value: unknown, translate: (code: string) => string): string {
  const shown = text(value);
  return shown.includes(".") ? translate(shown) : shown;
}

/** Whole minor units as an ungrouped major-unit decimal, without a float. */
export function dashboardMajorUnits(value: unknown): string {
  const match = /^([+-]?)(\d+)$/.exec(text(value).trim());
  if (!match) {
    return text(value).trim();
  }
  const digits = (match[2] ?? "").replace(/^0+/, "").padStart(3, "0");
  const sign = match[1] === "-" && /[1-9]/.test(digits) ? "-" : "";
  return `${sign}${digits.slice(0, -2)}.${digits.slice(-2)}`;
}

function dashboardValue(card: Record<string, unknown>): string {
  const value = unwrapBinding(card["value"]);
  return card["format"] === "money"
    ? formatKurus(value)
    : metricText(value, card["format"] ?? "count");
}

function dashboardPoints(card: Record<string, unknown>): readonly Record<string, unknown>[] {
  const money = card["format"] === "money";
  return tableRows(unwrapBinding(card["points"])).map((point) => ({
    ...point,
    value: money ? dashboardMajorUnits(point["value"]) : point["value"],
  }));
}

function listRow(row: Record<string, unknown>): string {
  const label = text(row["label"] ?? row["title"] ?? row["name"]);
  const value = text(row["value"]);
  return label !== "" && value !== "" ? `${label}: ${value}` : label || value;
}

export function XlargeDashboard(props: XlargeDashboardProps): JSX.Element {
  const board = computed(() => record(unwrapBinding(props.board())));
  const cards = computed(() => tableRows(unwrapBinding(props.cards())));
  const name = computed(() => translated(board()["name"], props.options.translate));
  const dropShown = computed(() => {
    const id = board()["id"];
    return board()["ready"] !== true && id !== undefined && id !== null && id !== "";
  });
  const drawChart = createXlargeChart(props.options);

  const drop = (): void => {
    const current = board();
    const id = current["id"];
    if (current["ready"] === true || id === undefined || id === null || id === "") {
      return;
    }
    const body: Record<string, unknown> = { id };
    if (current["version"] !== undefined && current["version"] !== null) {
      body["version"] = current["version"];
    }
    void sendXlargeActionWithAfter(
      props.table,
      "dashboards.drop",
      body,
      () => "screen:shell.boards",
    );
  };

  const chart = (card: () => Record<string, unknown>, testId: string): JSX.Element => {
    const values: Readonly<Record<string, () => unknown>> = {
      data: () => dashboardPoints(card()),
      kind: () => "line",
      format: () => card()["format"],
      label: () => undefined,
    };
    const bridge = {
      prop: (key: string) => values[key] ?? (() => undefined),
    } as A2uiComponentProps["bridge"];
    return drawChart({ ...props.table, bridge, testId });
  };

  return (
    <View testID={`${props.table.testId}:dashboard`} class="gap-3">
      <View class="flex-row flex-wrap items-center justify-between gap-2">
        <If when={name() !== ""}>
          <Text testID={`${props.table.testId}:dashboard:name`} role="header" class="text-lg font-semibold text-foreground">
            {name()}
          </Text>
        </If>
        <If when={dropShown()}>
          <Button
            testID={`${props.table.testId}:dashboard:drop`}
            accessibilityLabel={props.options.translate("dashboards.drop")}
            class={BUTTON_CLASS.danger}
            onPress={drop}
          >
            <Text class={BUTTON_TEXT_CLASS.danger}>{props.options.translate("dashboards.drop")}</Text>
          </Button>
        </If>
      </View>
      <If when={cards().length === 0}>
        <Text testID={`${props.table.testId}:dashboard:empty`} class="text-sm text-muted-foreground">
          {props.options.translate("dashboards.empty")}
        </Text>
      </If>
      <View class="flex-row flex-wrap gap-3">
        <Each of={cards().map((card, index) => ({ card, key: text(card["id"]) || `at:${index}` }))} key={(entry) => entry.key}>
          {(entry) => (
            <View
              testID={`${props.table.testId}:dashboard:card:${entry().key}`}
              class="min-w-56 flex-1 gap-2 rounded-(--radius) border border-border bg-card p-4"
            >
              <Text testID={`${props.table.testId}:dashboard:card:${entry().key}:title`} class="text-sm font-medium text-muted-foreground">
                {translated(entry().card["title"], props.options.translate)}
              </Text>
              <If when={entry().card["refused"] === true}>
                <Text testID={`${props.table.testId}:dashboard:card:${entry().key}:refused`} class="text-sm text-muted-foreground">
                  {props.options.translate("dashboards.refused")}
                </Text>
              </If>
              <If when={entry().card["refused"] !== true && (entry().card["kind"] === "number" || entry().card["kind"] === "formula")}>
                <Text testID={`${props.table.testId}:dashboard:card:${entry().key}:value`} class="text-2xl font-semibold text-foreground">
                  {dashboardValue(entry().card)}
                </Text>
              </If>
              <If when={entry().card["refused"] !== true && entry().card["kind"] === "chart"}>
                {chart(() => entry().card, `${props.table.testId}:dashboard:card:${entry().key}:chart`)}
              </If>
              <If when={entry().card["refused"] !== true && entry().card["kind"] === "list"}>
                <View class="gap-1">
                  <Each of={tableRows(unwrapBinding(entry().card["rows"]))} key={(row) => listRow(row)}>
                    {(row) => (
                      <Text class="text-sm text-foreground">{listRow(row())}</Text>
                    )}
                  </Each>
                  <Each of={Array.isArray(unwrapBinding(entry().card["rows"])) ? (unwrapBinding(entry().card["rows"]) as unknown[]).filter((row) => typeof row !== "object" || row === null) : []} key={(row) => text(row)}>
                    {(row) => <Text class="text-sm text-foreground">{text(row())}</Text>}
                  </Each>
                </View>
              </If>
            </View>
          )}
        </Each>
      </View>
    </View>
  );
}
