/**
 * xlarge catalog `Form` (`tech.yerly.xlarge/v1`) on Native Shell.
 *
 * Holds a draft for the `Field`s under it and, on submit:
 *
 * 1. refuses while a required field is empty (the message shows on the field);
 * 2. with `filters: "<tableId>"`, asks that table's `searchAction` again with
 *    its `searchInput` plus what the form holds (spec 008 in xlarge);
 * 3. otherwise sends the `submit` action with what the form holds, plus any
 *    literal `context` the form carries.
 *
 * With `confirm`, a valid submit asks first and only yes sends. A successful
 * send follows `after` with an empty context, as xlarge's `Button` does.
 *
 * With `once: true`, the submit context carries an `idempotencyKey` made by the
 * host (`newIdempotencyKey`, default a random key) and reused until a send is
 * accepted.
 *
 * Both go out as A2UI 1.0 `action` events (`name`, `context`) sourced from the
 * form, through the same dispatcher a Basic Catalog `Button` uses. A `dialog`
 * form is closed behind a button named by its `title` until pressed, and
 * closes again after a send.
 *
 * The submitted context also carries `version` when the form declares one: a
 * data binding is read at submit time, a literal goes as it is, and an absent
 * or null one adds nothing (`actionContext`). The whole form, dialog opener
 * included, follows `when` and `unless` as `guardShown` says.
 */

import { Text, View, computed, signal, type JSX } from "nsh";
import { Button } from "nsh/base";
import {
  isComponentNode,
  type ComponentNode,
} from "../../core/resolver";
import {
  unwrapBinding,
  unwrapOptionalString,
  type A2uiComponentProps,
} from "../../renderer/A2uiSurface";
import type { A2uiComponentRenderer } from "../../renderer/registry";
import { extractChildNodes } from "../basic/layout_helpers";
import { AskPanel, sendXlargeActionWithAfter } from "./ask";
import {
  FormDraftContext,
  createFormDraft,
  readGuard,
  type ResolvedXlargeOptions,
} from "./context";
import {
  actionContext,
  askStep,
  guardShown,
  heldValues,
  missingRequired,
  onceContext,
  onceKey,
  type FieldSpec,
} from "./model";

/** The `Field`s drawn under `node`, depth first, not crossing a nested `Form`. */
export function collectFieldSpecs(node: ComponentNode): readonly FieldSpec[] {
  const out: FieldSpec[] = [];
  const visit = (current: ComponentNode, isRoot: boolean): void => {
    if (!isRoot && current.type === "Form") {
      return;
    }
    if (current.type === "Field") {
      const name = current.props["field"];
      if (typeof name === "string" && name.length > 0) {
        const checks = current.props["checks"];
        out.push({
          name,
          required: Array.isArray(checks) && checks.includes("required"),
          fallback: unwrapBinding(current.props["default"]),
          flag: current.props["input"] === "flag",
        });
      }
    }
    for (const value of Object.values(current.props)) {
      if (isComponentNode(value)) {
        visit(value, false);
      } else if (Array.isArray(value)) {
        for (const item of value) {
          if (isComponentNode(item)) {
            visit(item, false);
          }
        }
      }
    }
  };
  visit(node, true);
  return out;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const PRIMARY_BUTTON =
  "min-h-[44px] flex-row items-center justify-center rounded-(--radius) bg-primary px-4 py-2 hover:opacity-90 active:opacity-80 disabled:opacity-50 focus-visible:outline-2";
const SECONDARY_BUTTON =
  "min-h-[44px] flex-row items-center justify-center rounded-(--radius) border border-border bg-secondary px-4 py-2 hover:bg-muted active:opacity-80 disabled:opacity-50 focus-visible:outline-2";

export function createXlargeForm(
  options: ResolvedXlargeOptions,
): A2uiComponentRenderer {
  return function XlargeForm(props: A2uiComponentProps): JSX.Element {
    const draft = createFormDraft();

    const childrenProp = props.bridge.prop("children");
    const titleProp = props.bridge.prop("title");
    const submitProp = props.bridge.prop("submit");
    const submitLabelProp = props.bridge.prop("submitLabel");
    const confirmProp = props.bridge.prop("confirm");
    const afterProp = props.bridge.prop("after");
    const filtersProp = props.bridge.prop("filters");
    const dialogProp = props.bridge.prop("dialog");
    const contextProp = props.bridge.prop("context");
    const rowProp = props.bridge.prop("row");
    const whenProp = props.bridge.prop("when");
    const unlessProp = props.bridge.prop("unless");

    const children = computed(() => extractChildNodes(childrenProp()));
    const shown = computed(() => guardShown(readGuard(whenProp()), readGuard(unlessProp())));
    const title = computed(() => {
      const code = unwrapOptionalString(titleProp());
      return code !== undefined ? options.translate(code) : undefined;
    });
    const submitLabel = computed(() =>
      options.translate(unwrapOptionalString(submitLabelProp()) ?? "action.save"),
    );
    const isDialog = computed(() => dialogProp() === true);
    const open = signal(false);
    const showBody = computed(() => !isDialog() || open());
    const asking = signal(false);
    const sending = signal(false);

    // The key repeated submits of a `once` form share until the host accepts one.
    let idempotencyKey: string | undefined;

    const validate = (): boolean => {
      const fields = collectFieldSpecs(props.node);
      const missing = missingRequired(fields, draft.values());
      if (missing.length > 0) {
        const errors: Record<string, string> = {};
        for (const name of missing) {
          errors[name] = options.requiredMessage;
        }
        draft.errors.set(errors);
        return false;
      }
      draft.errors.set({});
      return true;
    };

    const send = async (): Promise<void> => {
      if (sending() || !validate()) {
        return;
      }
      const fields = collectFieldSpecs(props.node);
      const held = heldValues(fields, draft.values());
      const read = (path: string): unknown =>
        props.store.dataSignal(path, props.node.dataPath)();
      const version = actionContext(
        undefined,
        read,
        props.store.surface.components.get(props.node.componentId)?.properties["version"],
      );

      let payload: {
        readonly name: string;
        readonly context: Record<string, unknown>;
      } | undefined;
      const filters = unwrapOptionalString(filtersProp());
      if (filters !== undefined) {
        const table = props.store.surface.components.get(filters);
        const tableProps = table?.properties ?? {};
        const searchAction = tableProps["searchAction"];
        if (typeof searchAction !== "string" || searchAction.length === 0) {
          return;
        }
        const base = isObject(tableProps["searchInput"]) ? tableProps["searchInput"] : {};
        payload = { name: searchAction, context: { ...base, ...held, ...version } };
      } else {
        const submit = unwrapOptionalString(submitProp());
        if (submit === undefined) {
          return;
        }
        const given = isObject(contextProp()) ? (contextProp() as Record<string, unknown>) : {};
        payload = { name: submit, context: { ...given, ...held, ...version } };
      }

      if (payload === undefined) {
        return;
      }

      if (filters === undefined) {
        const once =
          props.store.surface.components.get(props.node.componentId)?.properties["once"] === true;
        const key = onceKey(once, idempotencyKey, options.newIdempotencyKey);
        if (key !== undefined) {
          idempotencyKey = key;
          payload = { name: payload.name, context: onceContext(payload.context, key) };
        }
      }

      sending.set(true);
      try {
        await sendXlargeActionWithAfter(
          props,
          payload.name,
          payload.context,
          () => unwrapOptionalString(afterProp()),
          () => {
            idempotencyKey = undefined;
            if (filters === undefined) {
              draft.reset();
              open.set(false);
            }
          },
        );
      } finally {
        sending.set(false);
      }
    };

    const step = (which: "press" | "yes" | "cancel"): void => {
      if (sending()) {
        return;
      }
      const confirm = confirmProp() === true;
      if (which === "press" && confirm && !validate()) {
        return;
      }
      const next = askStep(which, confirm);
      asking.set(next.asking);
      if (next.send) {
        void send();
      }
    };

    return (
      <If when={shown()}>
        <View testID={props.testId} class="gap-3">
          <If when={isDialog() && !open()}>
            <Button
              testID={`${props.testId}:open`}
              accessibilityLabel={title() ?? submitLabel()}
              class={PRIMARY_BUTTON}
              onPress={() => open.set(true)}
            >
              <Text class="text-sm font-medium text-primary-foreground">
                {title() ?? submitLabel()}
              </Text>
            </Button>
          </If>
          <If when={showBody()}>
            <View
              testID={`${props.testId}:body`}
              class={isDialog() ? "gap-3 rounded-(--radius) border border-border bg-card p-4" : "gap-3"}
              role={isDialog() ? "dialog" : "group"}
              accessibilityLabel={title()}
            >
              <If when={isDialog() && title() !== undefined}>
                <Text testID={`${props.testId}:title`} role="header" class="text-base font-semibold text-foreground">
                  {title() ?? ""}
                </Text>
              </If>
              <FormDraftContext.Provider value={draft}>
                <View class={rowProp() === true ? "flex-row flex-wrap gap-3" : "gap-3"}>
                  <Each of={children()} key={(child) => child.id}>
                    {(child) => props.renderNode(child())}
                  </Each>
                </View>
              </FormDraftContext.Provider>
              <View class="flex-row gap-2">
                <Button
                  testID={`${props.testId}:submit`}
                  accessibilityLabel={submitLabel()}
                  disabled={sending() || asking()}
                  class={PRIMARY_BUTTON}
                  onPress={() => step("press")}
                >
                  <Text class="text-sm font-medium text-primary-foreground">{submitLabel()}</Text>
                </Button>
                <If when={isDialog()}>
                  <Button
                    testID={`${props.testId}:cancel`}
                    accessibilityLabel={options.cancelLabel}
                    class={SECONDARY_BUTTON}
                    onPress={() => {
                      draft.reset();
                      open.set(false);
                    }}
                  >
                    <Text class="text-sm text-secondary-foreground">{options.cancelLabel}</Text>
                  </Button>
                </If>
              </View>
              <If when={asking()}>
                <AskPanel
                  testId={`${props.testId}:ask`}
                  question={options.confirmQuestion}
                  yesLabel={submitLabel()}
                  cancelLabel={options.cancelLabel}
                  busy={sending()}
                  onYes={() => step("yes")}
                  onCancel={() => step("cancel")}
                />
              </If>
            </View>
          </If>
        </View>
      </If>
    );
  };
}
