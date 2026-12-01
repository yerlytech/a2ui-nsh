/**
 * The card the xlarge dashboard builder makes from the values a person typed.
 *
 * `Table.build` draws the builder only for the literal `dashboards.save`; its
 * Add button turns the typed dashboard name and next-card boxes into a card
 * for the `dashboards.save` context. This module holds that pure rule, away
 * from the drawing in `DashboardBuild.tsx`.
 */

export const DASHBOARD_CARD_KINDS = ["number", "chart", "list", "formula"] as const;

export type DashboardCardKind = (typeof DASHBOARD_CARD_KINDS)[number];

/** What the builder boxes hold for the next card. */
export interface DashboardCardInput {
  readonly title?: unknown;
  readonly kind?: unknown;
  readonly formula?: unknown;
  readonly action?: unknown;
  readonly measure?: unknown;
  readonly by?: unknown;
  readonly columns?: unknown;
}

/** One card as the dashboard builder appends and saves it. */
export interface DashboardCard {
  readonly kind: DashboardCardKind;
  readonly title: string;
  readonly action: string;
  readonly measure: string;
  readonly formula?: string;
  readonly by?: string;
  readonly columns?: readonly string[];
}

function trimmed(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** A known card kind, or `number` for anything else. */
export function dashboardCardKind(value: unknown): DashboardCardKind {
  const kind = trimmed(value);
  return (DASHBOARD_CARD_KINDS as readonly string[]).includes(kind)
    ? (kind as DashboardCardKind)
    : "number";
}

/** The comma-separated column names, each trimmed, with empty names dropped. */
export function dashboardColumns(value: unknown): readonly string[] {
  return trimmed(value)
    .split(",")
    .map((name) => name.trim())
    .filter((name) => name !== "");
}

/**
 * Builds one card. A formula card drops its action and always counts; an
 * empty `by` and an empty column list are omitted rather than sent empty.
 */
export function buildDashboardCard(input: DashboardCardInput): DashboardCard {
  const kind = dashboardCardKind(input.kind);
  const formula = kind === "formula";
  const by = trimmed(input.by);
  const columns = dashboardColumns(input.columns);
  return {
    kind,
    title: trimmed(input.title),
    action: formula ? "" : trimmed(input.action),
    measure: formula ? "count" : trimmed(input.measure) || "count",
    ...(formula ? { formula: trimmed(input.formula) } : {}),
    ...(by !== "" ? { by } : {}),
    ...(columns.length > 0 ? { columns } : {}),
  };
}
