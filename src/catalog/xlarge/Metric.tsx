/**
 * xlarge catalog `Metric` (`tech.yerly.xlarge/v1`) on Native Shell.
 *
 * One number with its change: the translated `label`, the bound `value`
 * formatted by `format` from its text (never through a float), and the bound
 * `change` as xlarge draws it whatever `format` is: ▲ or ▼ and a whole-number
 * percent (rounded half away from zero on the text), then the host's
 * `againstBeforeLabel` ("vs before"). It is coloured by `better` (`up` or
 * `down`): the better way in the primary colour, the other in the destructive
 * one, a flat change muted. A change that is not a number draws nothing.
 * `accent` colours the card's edge (xlarge's colour name `rose`/`red`, or a
 * `Text.tone` word: `metricAccent`) and `hint` (a code) shows under it.
 * An `icon` (a Basic Catalog icon name) draws beside the label, decorative
 * (hidden from screen readers); another name draws no icon.
 */

import { Canvas, Path2D, Text, View, computed, token, type JSX } from "nsh";
import { BASIC_ICON_PATHS } from "../basic/icon_paths";
import {
  unwrapBinding,
  unwrapOptionalString,
  type A2uiComponentProps,
} from "../../renderer/A2uiSurface";
import type { A2uiComponentRenderer } from "../../renderer/registry";
import type { ResolvedXlargeOptions } from "./context";
import {
  changeDirection,
  changePercent,
  changeTone,
  metricAccent,
  metricText,
  type ChangeTone,
  type TextTone,
} from "./model";

const CHANGE_CLASS: Readonly<Record<ChangeTone, string>> = {
  good: "text-sm font-medium text-primary",
  bad: "text-sm font-medium text-destructive",
  neutral: "text-sm text-muted-foreground",
};

const ACCENT_CLASS: Readonly<Record<TextTone, string>> = {
  plain: "border-border",
  muted: "border-border",
  strong: "border-foreground",
  accent: "border-primary",
  danger: "border-destructive",
};
const ICON_SIZE = 18;
const ICON_VIEWBOX = 24;
const ICON_COLOR = "muted-foreground";

export function createXlargeMetric(
  options: ResolvedXlargeOptions,
): A2uiComponentRenderer {
  return function XlargeMetric(props: A2uiComponentProps): JSX.Element {
    const labelProp = props.bridge.prop("label");
    const valueProp = props.bridge.prop("value");
    const formatProp = props.bridge.prop("format");
    const changeProp = props.bridge.prop("change");
    const betterProp = props.bridge.prop("better");
    const accentProp = props.bridge.prop("accent");
    const hintProp = props.bridge.prop("hint");
    const iconProp = props.bridge.prop("icon");

    const translated = (value: unknown): string | undefined => {
      const code = unwrapOptionalString(value);
      return code !== undefined ? options.translate(code) : undefined;
    };
    const label = computed(() => translated(labelProp()));
    const iconPath = computed(() => {
      const name = unwrapOptionalString(iconProp());
      return name !== undefined ? BASIC_ICON_PATHS[name] : undefined;
    });
    const hint = computed(() => translated(hintProp()));
    const format = computed(() => unwrapBinding(formatProp()));
    const value = computed(() => metricText(unwrapBinding(valueProp()), format()));
    const change = computed(() => {
      const raw = unwrapBinding(changeProp());
      const percent = changePercent(raw);
      if (percent === undefined) {
        return undefined;
      }
      const direction = changeDirection(raw);
      const arrow = direction === "up" ? "▲ " : direction === "down" ? "▼ " : "";
      return {
        text: `${arrow}${percent}`,
        tone: changeTone(direction, unwrapBinding(betterProp())),
      };
    });
    const changeLabel = computed(() => {
      const shown = change();
      return shown !== undefined ? `${shown.text} ${options.againstBeforeLabel}` : undefined;
    });
    const frame = computed(
      () =>
        `gap-1 rounded-(--radius) border border-l-4 bg-card p-4 ${ACCENT_CLASS[metricAccent(unwrapBinding(accentProp()))]}`,
    );

    return (
      <View
        testID={props.testId}
        class={frame()}
        accessibilityLabel={[label(), value(), changeLabel()].filter((part) => part).join(", ")}
      >
        <If when={label() !== undefined}>
          <View testID={`${props.testId}:heading`} class="flex-row items-center gap-1">
            <If when={iconPath() !== undefined}>
              <Canvas
                testID={`${props.testId}:icon`}
                style={{ width: ICON_SIZE, height: ICON_SIZE }}
                accessibilityElementsHidden={true}
                importantForAccessibility="no-hide-descendants"
                draw={(cx, size) => {
                  const data = iconPath();
                  if (data === undefined) {
                    return;
                  }
                  const width = size.width > 0 ? size.width : ICON_SIZE;
                  const height = size.height > 0 ? size.height : ICON_SIZE;
                  cx.save();
                  cx.scale(width / ICON_VIEWBOX, height / ICON_VIEWBOX);
                  cx.fillStyle = token(ICON_COLOR);
                  cx.fill(new Path2D(data), "evenodd");
                  cx.restore();
                }}
              />
            </If>
            <Text testID={`${props.testId}:label`} class="text-sm text-muted-foreground">
              {label() ?? ""}
            </Text>
          </View>
        </If>
        <Text testID={`${props.testId}:value`} class="text-2xl font-semibold text-foreground">
          {value()}
        </Text>
        <If when={change() !== undefined}>
          <View
            testID={`${props.testId}:change`}
            class="flex-row flex-wrap items-center gap-1"
            accessibilityLabel={changeLabel() ?? ""}
          >
            <Text testID={`${props.testId}:change:percent`} class={CHANGE_CLASS[change()?.tone ?? "neutral"]}>
              {change()?.text ?? ""}
            </Text>
            <Text testID={`${props.testId}:change:against`} class="text-xs text-muted-foreground">
              {options.againstBeforeLabel}
            </Text>
          </View>
        </If>
        <If when={hint() !== undefined}>
          <Text testID={`${props.testId}:hint`} class="text-xs text-muted-foreground">
            {hint() ?? ""}
          </Text>
        </If>
      </View>
    );
  };
}
