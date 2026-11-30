/**
 * xlarge catalog `Card` (`tech.yerly.xlarge/v1`) on Native Shell.
 *
 * Unlike the Basic Catalog `Card` (one `child`), xlarge's card holds a
 * `children` list under an optional `title` (an i18n code), `heading` and
 * `subtitle` (dynamic strings). `headingPrefix` translates a non-empty heading;
 * a bound `state` adds a visible badge translated with `enumPrefix` and coloured
 * by `tones`. `plain` drops the border. `when` and `unless` (data bindings) hide
 * it as `guardShown` says.
 */

import { Text, View, computed, type JSX } from "nsh";
import {
  unwrapBinding,
  unwrapOptionalString,
  type A2uiComponentProps,
} from "../../renderer/A2uiSurface";
import type { A2uiComponentRenderer } from "../../renderer/registry";
import { extractChildNodes } from "../basic/layout_helpers";
import { toneColor } from "./Chart";
import { readGuard, type ResolvedXlargeOptions } from "./context";
import { cardHeading, cardStateText, cardStateTone, guardShown } from "./model";

export function createXlargeCard(
  options: ResolvedXlargeOptions,
): A2uiComponentRenderer {
  return function XlargeCard(props: A2uiComponentProps): JSX.Element {
    const childrenProp = props.bridge.prop("children");
    const titleProp = props.bridge.prop("title");
    const headingProp = props.bridge.prop("heading");
    const headingPrefixProp = props.bridge.prop("headingPrefix");
    const stateProp = props.bridge.prop("state");
    const enumPrefixProp = props.bridge.prop("enumPrefix");
    const tonesProp = props.bridge.prop("tones");
    const subtitleProp = props.bridge.prop("subtitle");
    const plainProp = props.bridge.prop("plain");
    const whenProp = props.bridge.prop("when");
    const unlessProp = props.bridge.prop("unless");
    const shown = computed(() => guardShown(readGuard(whenProp()), readGuard(unlessProp())));

    const children = computed(() => extractChildNodes(childrenProp()));
    const title = computed(() => {
      const code = unwrapOptionalString(titleProp());
      return code !== undefined ? options.translate(code) : undefined;
    });
    const headingValue = computed(() => unwrapOptionalString(headingProp()));
    const heading = computed(() =>
      cardHeading(
        headingValue(),
        unwrapBinding(headingPrefixProp()),
        title(),
        options.translate,
      ),
    );
    const state = computed(() => unwrapBinding(stateProp()));
    const stateText = computed(() =>
      cardStateText(state(), unwrapBinding(enumPrefixProp()), options.translate),
    );
    const stateTone = computed(() => cardStateTone(unwrapBinding(tonesProp()), state()));
    const headingLabel = computed(() =>
      stateText() === undefined ? heading() : `${heading() ?? ""} ${stateText()}`.trim(),
    );
    const subtitle = computed(() => unwrapOptionalString(subtitleProp()));
    const frame = computed(() =>
      plainProp() === true
        ? "gap-4"
        : "gap-4 rounded-(--radius) border border-border bg-card p-4",
    );

    return (
      <If when={shown()}>
        <View
          testID={props.testId}
          class={frame()}
          role={title() !== undefined ? "region" : undefined}
          accessibilityLabel={title()}
        >
          <If when={title() !== undefined && stateText() === undefined}>
            <Text
              testID={`${props.testId}:title`}
              role="header"
              class="text-lg font-semibold text-foreground"
            >
              {title() ?? ""}
            </Text>
          </If>
          <If when={headingValue() !== undefined && stateText() === undefined}>
            <Text testID={`${props.testId}:heading`} class="text-base font-medium text-foreground">
              {heading() ?? ""}
            </Text>
          </If>
          <If when={stateText() !== undefined}>
            <View
              role="header"
              accessibilityLabel={headingLabel()}
              class="flex-row items-center justify-between gap-2"
            >
              <If when={heading() !== undefined}>
                <Text testID={`${props.testId}:heading`} class="text-base font-medium text-foreground">
                  {heading() ?? ""}
                </Text>
              </If>
              <Text
                testID={`${props.testId}:state`}
                class="rounded-full border border-border px-2 py-0.5 text-xs font-medium"
                style={{ color: toneColor(stateTone()) }}
              >
                {stateText() ?? ""}
              </Text>
            </View>
          </If>
          <If when={subtitle() !== undefined}>
            <Text testID={`${props.testId}:subtitle`} class="text-sm text-muted-foreground">
              {subtitle() ?? ""}
            </Text>
          </If>
          <Each of={children()} key={(child) => child.id}>
            {(child) => props.renderNode(child())}
          </Each>
        </View>
      </If>
    );
  };
}
