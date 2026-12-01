/**
 * The dashboard builder an xlarge `Table` draws when `build` is exactly
 * `dashboards.save`, above the table rows or bound dashboard cards.
 *
 * The person names a dashboard and fills the next card: title, kind, formula,
 * action, measure, by and columns. Add appends the card built by
 * `buildDashboardCard` and clears the title and formula; Save sends
 * `dashboards.save` with `{ name, cards }` and follows `screen:shell.boards`,
 * clearing the cards only after the host accepts the send.
 */

import { Text, View, signal, type JSX } from "nsh";
import { Button, Input, Radio, RadioGroup } from "nsh/base";
import type { A2uiComponentProps } from "../../renderer/A2uiSurface";
import {
  BUTTON_CLASS,
  BUTTON_TEXT_CLASS,
  sendXlargeActionWithAfter,
} from "./ask";
import type { ResolvedXlargeOptions } from "./context";
import {
  DASHBOARD_CARD_KINDS,
  buildDashboardCard,
  type DashboardCard,
  type DashboardCardKind,
} from "./dashboard_build";

const FIELD_CLASS =
  "min-h-[44px] rounded-(--radius) border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus-visible:outline-2";
const KIND_CLASS = "min-h-[36px] flex-row items-center gap-2 focus-visible:outline-2";

export interface XlargeDashboardBuildProps {
  readonly table: A2uiComponentProps;
  readonly options: ResolvedXlargeOptions;
}

export function XlargeDashboardBuild(props: XlargeDashboardBuildProps): JSX.Element {
  const name = signal("");
  const title = signal("");
  const kind = signal<DashboardCardKind>("number");
  const formula = signal("");
  const action = signal("");
  const measure = signal("count");
  const by = signal("");
  const columns = signal("");
  const cards = signal<readonly DashboardCard[]>([]);
  const sending = signal(false);
  const prefix = `${props.table.testId}:build`;
  const t = (code: string): string => props.options.translate(code);
  const fieldName = (code: string): string => t(`dashboards.field.${code}`);

  const add = (): void => {
    cards.set([
      ...cards(),
      buildDashboardCard({
        title: title(),
        kind: kind(),
        formula: formula(),
        action: action(),
        measure: measure(),
        by: by(),
        columns: columns(),
      }),
    ]);
    title.set("");
    formula.set("");
  };

  const save = (): void => {
    if (sending()) {
      return;
    }
    sending.set(true);
    void (async () => {
      try {
        await sendXlargeActionWithAfter(
          props.table,
          "dashboards.save",
          { name: name().trim(), cards: cards() },
          () => "screen:shell.boards",
          () => cards.set([]),
        );
      } finally {
        sending.set(false);
      }
    })();
  };

  const input = (
    code: string,
    value: () => string,
    set: (next: string) => void,
  ): JSX.Element => (
    <View class="gap-1">
      <Text class="text-xs font-medium text-muted-foreground">{fieldName(code)}</Text>
      <Input
        testID={`${prefix}:${code}`}
        value={value()}
        placeholder={fieldName(code)}
        accessibilityLabel={fieldName(code)}
        class={FIELD_CLASS}
        onChange={(event) => set(event.value)}
      />
    </View>
  );

  return (
    <View testID={prefix} class="gap-3 rounded-(--radius) border border-border bg-card p-4">
      {input("name", name, (next) => name.set(next))}
      {input("title", title, (next) => title.set(next))}
      <View class="gap-1">
        <Text class="text-xs font-medium text-muted-foreground">{fieldName("kind")}</Text>
        <RadioGroup
          testID={`${prefix}:kind`}
          accessibilityLabel={fieldName("kind")}
          class="gap-1"
        >
          <Each of={DASHBOARD_CARD_KINDS} key="index">
            {(entry) => (
              <Radio
                testID={`${prefix}:kind:${entry()}`}
                checked={kind() === entry()}
                accessibilityLabel={t(`dashboards.kind.${entry()}`)}
                class={KIND_CLASS}
                onChange={() => kind.set(entry())}
              >
                <Text class="text-sm text-foreground">{t(`dashboards.kind.${entry()}`)}</Text>
              </Radio>
            )}
          </Each>
        </RadioGroup>
      </View>
      {input("formula", formula, (next) => formula.set(next))}
      {input("action", action, (next) => action.set(next))}
      {input("measure", measure, (next) => measure.set(next))}
      {input("by", by, (next) => by.set(next))}
      {input("columns", columns, (next) => columns.set(next))}
      <View class="flex-row flex-wrap gap-2">
        <Button
          testID={`${prefix}:add`}
          accessibilityLabel={t("dashboards.action.add")}
          class={BUTTON_CLASS.secondary}
          onPress={add}
        >
          <Text class={BUTTON_TEXT_CLASS.secondary}>{t("dashboards.action.add")}</Text>
        </Button>
        <Button
          testID={`${prefix}:save`}
          accessibilityLabel={t("dashboards.action.save")}
          disabled={sending()}
          class={BUTTON_CLASS.primary}
          onPress={save}
        >
          <Text class={BUTTON_TEXT_CLASS.primary}>{t("dashboards.action.save")}</Text>
        </Button>
      </View>
      <If when={cards().length > 0}>
        <View testID={`${prefix}:cards`} class="gap-1">
          <Each of={cards().map((card, index) => ({ card, index }))} key="index">
            {(entry) => (
              <Text testID={`${prefix}:card:${entry().index}`} class="text-sm text-foreground">
                {entry().card.title}
              </Text>
            )}
          </Each>
        </View>
      </If>
    </View>
  );
}
