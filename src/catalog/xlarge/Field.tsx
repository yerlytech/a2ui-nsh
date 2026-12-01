/**
 * xlarge catalog `Field` (`tech.yerly.xlarge/v1`) on Native Shell.
 *
 * One input of a `Form`, keyed by `field`. `input` picks the control
 * (`fieldControl`): text, multiline (`note`), email, password, number
 * (`number`, `decimal`, `money`, `kurus` — typed text with a decimal keypad,
 * never a float), date (`DatePicker`), and select (`choice` from `options` or
 * `optionsAt`, `record` from the rows under `/<from>`), a checkbox (`flag`),
 * and a checkbox per row under `/<from>` (`records`, the chosen `value` keys in
 * row order), and a file picker (`file`, asked of the host `upload` option
 * with `accept` and `retention`; without that option it draws the text box
 * as before). `labelParams` fills the translated label. A text field with
 * `suggest` asks that action after a pause and lists its answer to pick or
 * ignore. `autofill` maps a known word to the Input `autoComplete`, and
 * `one-time-code` also asks for the decimal keypad. Unknown inputs draw as text.
 * `when` (a data binding) hides the field as `guardShown` says, and a
 * hidden field's draft value is dropped, so it is not sent with the
 * enclosing `Form`.
 *
 * The value lives in the enclosing `Form`'s draft (`FormDraftContext`), not in
 * the surface data model: xlarge's catalog binds no property to it.
 */

import { Text, View, cleanup, computed, effect, signal, type JSX, type KeyboardType } from "nsh";
import { Button, Checkbox, DatePicker, Input, Select } from "nsh/base";
import {
  unwrapBinding,
  unwrapOptionalString,
  type A2uiComponentProps,
} from "../../renderer/A2uiSurface";
import type { A2uiComponentRenderer } from "../../renderer/registry";
import {
  FormDraftContext,
  createFormDraft,
  readGuard,
  type ResolvedXlargeOptions,
} from "./context";
import { BUTTON_CLASS, BUTTON_TEXT_CLASS, sendXlargeAction } from "./ask";
import {
  parseFieldLinks,
  safeFieldLinkHref,
  splitLinkedSentence,
} from "./field_links";
import {
  SUGGEST_LIMIT,
  SUGGEST_PAUSE_MS,
  actionContext,
  autofillOf,
  fieldControl,
  fieldKeyboardType,
  fieldOptions,
  guardShown,
  isBlank,
  messageText,
  recordRowsPath,
  suggestQuery,
  suggestionItems,
} from "./model";

function asText(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  return typeof value === "string" ? value : String(value);
}

/** A property as the string the surface gave, or `undefined` when absent. */
function asGivenText(value: unknown): string | undefined {
  const raw = unwrapBinding(value);
  return typeof raw === "string" ? raw : undefined;
}

export function createXlargeField(
  options: ResolvedXlargeOptions,
): A2uiComponentRenderer {
  return function XlargeField(props: A2uiComponentProps): JSX.Element {
    // A field outside any form still works, on a draft of its own.
    const draft = FormDraftContext() ?? createFormDraft();

    const fieldProp = props.bridge.prop("field");
    const inputProp = props.bridge.prop("input");
    const autofillProp = props.bridge.prop("autofill");
    const acceptProp = props.bridge.prop("accept");
    const retentionProp = props.bridge.prop("retention");
    const labelProp = props.bridge.prop("label");
    const labelParamsProp = props.bridge.prop("labelParams");
    const linksProp = props.bridge.prop("links");
    const exampleProp = props.bridge.prop("example");
    const checksProp = props.bridge.prop("checks");
    const defaultProp = props.bridge.prop("default");
    const fromProp = props.bridge.prop("from");
    const optionsProp = props.bridge.prop("options");
    const optionsAtProp = props.bridge.prop("optionsAt");
    const optionPrefixProp = props.bridge.prop("optionPrefix");
    const valueKeyProp = props.bridge.prop("value");
    const showProp = props.bridge.prop("show");
    const suggestProp = props.bridge.prop("suggest");
    const whenProp = props.bridge.prop("when");

    const name = computed(() => asText(fieldProp()));
    const shown = computed(() => guardShown(readGuard(whenProp()), undefined));
    const control = computed(() => fieldControl(inputProp()));
    const autofill = computed(() => autofillOf(autofillProp()));
    const label = computed(() => {
      const code = unwrapOptionalString(labelProp());
      if (code === undefined) {
        return "";
      }
      const params = actionContext(labelParamsProp(), (path) =>
        props.store.dataSignal(path, props.node.dataPath)(),
      );
      return messageText(code, params, options.translate);
    });
    const links = computed(() => parseFieldLinks(unwrapBinding(linksProp())));
    const linkedFlag = computed(
      () => control() === "flag" && links().length > 0,
    );
    const sentence = computed(() =>
      linkedFlag()
        ? splitLinkedSentence(label(), links(), options.translate)
        : [],
    );
    const linkedName = computed(() =>
      sentence()
        .map((part) => part.text)
        .join(""),
    );
    const example = computed(() => {
      const code = unwrapOptionalString(exampleProp());
      return code !== undefined ? options.translate(code) : undefined;
    });
    const required = computed(() => {
      const checks = checksProp();
      return Array.isArray(checks) && checks.includes("required");
    });
    const fallback = computed(() => unwrapBinding(defaultProp()));
    const current = computed<unknown>(() => {
      const typed = draft.values()[name()];
      return isBlank(typed) ? fallback() : typed;
    });
    const error = computed(() => draft.errors()[name()]);
    // A hidden field drops its value so the enclosing form cannot send it.
    effect(() => {
      if (shown()) {
        return;
      }
      const field = name();
      draft.values.update((prev) => {
        if (!(field in prev)) {
          return prev;
        }
        const next = { ...prev };
        delete next[field];
        return next;
      });
      draft.errors.update((prev) => {
        if (!(field in prev)) {
          return prev;
        }
        const next = { ...prev };
        delete next[field];
        return next;
      });
    });

    const accept = computed(() => asGivenText(acceptProp()));
    const retention = computed(() => asGivenText(retentionProp()));
    const upload = options.upload;
    const fileInput = computed(() => control() === "file" && upload !== undefined);
    const sendingFile = signal(false);
    const pickedFile = signal<{ readonly id: string; readonly name: string } | null>(null);
    const pickedName = computed(() => {
      const picked = pickedFile();
      return picked !== null && draft.values()[name()] === picked.id
        ? picked.name
        : undefined;
    });

    /** Clears one field from the draft before a new pick replaces it. */
    const clearDraftField = (field: string): void => {
      draft.values.update((prev) => {
        if (!(field in prev)) {
          return prev;
        }
        const next = { ...prev };
        delete next[field];
        return next;
      });
      draft.errors.update((prev) => {
        if (!(field in prev)) {
          return prev;
        }
        const next = { ...prev };
        delete next[field];
        return next;
      });
    };

    const pickFile = (): void => {
      if (upload === undefined || sendingFile()) {
        return;
      }
      const field = name();
      // The bytes go up now, not at submit; a new pick clears the earlier
      // attachment id before its own upload answers.
      clearDraftField(field);
      pickedFile.set(null);
      sendingFile.set(true);
      const request: { accept?: string; retention?: string } = {};
      const accepted = accept();
      const kept = retention();
      if (accepted !== undefined) {
        request.accept = accepted;
      }
      if (kept !== undefined) {
        request.retention = kept;
      }
      void (async () => {
        try {
          const answer = await upload(request);
          if (answer === null) {
            return;
          }
          draft.set(field, answer.id);
          pickedFile.set({ id: answer.id, name: answer.name });
        } catch {
          draft.errors.update((prev) => ({
            ...prev,
            [field]: options.translate("file.failed"),
          }));
        } finally {
          sendingFile.set(false);
        }
      })();
    };

    const rowsPath = computed(() =>
      control() === "select" || control() === "records"
        ? recordRowsPath(fromProp())
        : undefined,
    );
    const rows = computed<unknown>(() => {
      const path = rowsPath();
      return path !== undefined ? props.store.dataSignal(path)() : undefined;
    });
    const choices = computed(() =>
      fieldOptions(
        {
          input: inputProp(),
          options: optionsProp(),
          ...(optionsAtProp() !== undefined
            ? { optionsAt: unwrapBinding(optionsAtProp()) }
            : {}),
          optionPrefix: optionPrefixProp(),
          value: unwrapBinding(valueKeyProp()),
          show: showProp(),
        },
        rows(),
        options.translate,
      ),
    );

    const suggestAction = computed(() => unwrapOptionalString(suggestProp()));
    const rawAnswer = computed(() => options.answer?.());
    const suggestions = signal<readonly string[]>([]);
    let suggestTimer: unknown;
    let waiting:
      | {
          readonly before: Readonly<Record<string, unknown>> | null | undefined;
          readonly query: string;
        }
      | undefined;

    const cancelSuggestionWait = (): void => {
      if (suggestTimer !== undefined) {
        options.timers.clearTimeout(suggestTimer);
        suggestTimer = undefined;
      }
      waiting = undefined;
    };

    effect(() => {
      const answer = rawAnswer();
      const requested = waiting;
      if (requested === undefined || answer == null || answer === requested.before) {
        return;
      }
      waiting = undefined;
      suggestions.set(suggestionItems(answer));
    });

    const changeText = (value: string): void => {
      draft.set(name(), value);
      cancelSuggestionWait();
      suggestions.set([]);
      const action = suggestAction();
      const query = suggestQuery(value);
      if (action === undefined || query === undefined) {
        return;
      }
      const requested = { before: rawAnswer(), query };
      suggestTimer = options.timers.setTimeout(() => {
        suggestTimer = undefined;
        waiting = requested;
        void (async () => {
          const sent = await sendXlargeAction(props, action, {
            query,
            limit: SUGGEST_LIMIT,
          });
          if (!sent && waiting === requested) {
            waiting = undefined;
          }
        })();
      }, SUGGEST_PAUSE_MS);
    };

    const pickSuggestion = (value: string): void => {
      cancelSuggestionWait();
      suggestions.set([]);
      draft.set(name(), value);
    };
    cleanup(cancelSuggestionWait);

    const chosenTitle = computed(() => {
      const held = current();
      if (isBlank(held)) {
        return undefined;
      }
      const value = asText(held);
      return choices().find((choice) => choice.value === value)?.title ?? value;
    });

    const selectedRecords = computed<readonly string[]>(() => {
      const held = current();
      return Array.isArray(held) ? held.map(asText) : [];
    });

    /** Keeps the chosen rows in row order, as xlarge's multi-select does. */
    const toggleRecord = (value: string, chosen: boolean): void => {
      const held = new Set(selectedRecords());
      if (chosen) {
        held.add(value);
      } else {
        held.delete(value);
      }
      const ordered = choices()
        .map((choice) => choice.value)
        .filter((choice) => held.has(choice));
      for (const kept of held) {
        if (!ordered.includes(kept)) {
          ordered.push(kept);
        }
      }
      draft.set(name(), ordered);
    };

    const keyboardType = computed<KeyboardType>(() =>
      fieldKeyboardType(control(), autofill()),
    );

    const borderClass = computed(() =>
      error() !== undefined ? "border-destructive" : "border-input focus:border-primary",
    );
    const boxClass = computed(
      () =>
        `w-full rounded-(--radius) border bg-background px-3 text-sm text-foreground ${
          control() === "multiline" ? "min-h-[88px] py-2.5" : "min-h-[44px] py-2"
        } ${borderClass()} focus-visible:outline-2`,
    );
    const accessibleName = computed(() =>
      label().length > 0 ? label() : name(),
    );

    // A date is held as `YYYY-MM-DD`; anything else the picker cannot show.
    const datePart = computed(() => {
      const text = asText(current());
      return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : null;
    });
    const dateOpen = signal(false);

    return (
      <If when={shown()}>
      <View testID={`${props.testId}:container`} class="gap-1.5">
        <If when={label().length > 0 && !linkedFlag()}>
          <Text
            testID={`${props.testId}:label`}
            class={
              error() !== undefined
                ? "text-sm font-medium text-destructive"
                : "text-sm font-medium text-foreground"
            }
          >
            {required() ? `${label()} *` : label()}
          </Text>
        </If>

        <If when={control() === "flag"}>
          <Checkbox
            testID={props.testId}
            checked={current() === true}
            accessibilityLabel={linkedFlag() ? linkedName() : accessibleName()}
            class="group min-h-[44px] flex-row items-center gap-2.5 py-2 focus-visible:outline-2"
            indicatorClass="h-5 w-5 items-center justify-center rounded border border-input bg-background checked:border-primary checked:bg-primary"
            indicator={
              <If when={current() === true}>
                <Text class="text-xs text-primary-foreground">✓</Text>
              </If>
            }
            onChange={(event) => {
              draft.set(name(), event.checked);
            }}
          >
            <If when={linkedFlag()}>
              <View class="flex-1 flex-row flex-wrap items-center">
                <Each of={sentence()} key={(part) => part.key}>
                  {(part) => {
                    const hrefValue = part().href;
                    const href =
                      hrefValue !== undefined && options.openUrl !== undefined
                        ? safeFieldLinkHref(hrefValue)
                        : undefined;
                    return href !== undefined && options.openUrl !== undefined ? (
                      <Button
                        testID={`${props.testId}:link:${part().key}`}
                        role="link"
                        accessibilityLabel={part().text}
                        class="min-h-[24px] flex-row items-center rounded px-0.5 focus-visible:outline-2"
                        onPress={() => options.openUrl?.(href)}
                      >
                        <Text class="text-sm text-primary underline">{part().text}</Text>
                      </Button>
                    ) : (
                      <Text class="text-sm text-foreground">{part().text}</Text>
                    );
                  }}
                </Each>
              </View>
            </If>
          </Checkbox>
        </If>

        <If when={control() === "records"}>
          <View
            testID={`${props.testId}:group`}
            role="group"
            accessibilityLabel={accessibleName()}
            class="gap-1"
          >
            <Each of={choices()} key={(choice) => choice.value}>
              {(choice) => (
                <Checkbox
                  testID={`${props.testId}:option:${choice().value}`}
                  checked={selectedRecords().includes(choice().value)}
                  accessibilityLabel={choice().title}
                  class="group min-h-[44px] flex-row items-center gap-2.5 py-2 focus-visible:outline-2"
                  indicatorClass="h-5 w-5 items-center justify-center rounded border border-input bg-background checked:border-primary checked:bg-primary"
                  indicator={
                    <If when={selectedRecords().includes(choice().value)}>
                      <Text class="text-xs text-primary-foreground">✓</Text>
                    </If>
                  }
                  onChange={(event) => {
                    toggleRecord(choice().value, event.checked);
                  }}
                >
                  <Text class="text-sm text-foreground">{choice().title}</Text>
                </Checkbox>
              )}
            </Each>
          </View>
        </If>

        <If when={control() === "select"}>
          <Select
            testID={props.testId}
            items={choices().map((choice) => ({
              value: choice.value,
              title: choice.title,
            }))}
            value={isBlank(current()) ? null : asText(current())}
            placeholder={example() ?? null}
            searchable={choices().length > 8}
            accessibilityLabel={accessibleName()}
            trigger={
              <View
                testID={`${props.testId}:trigger`}
                class={`${boxClass()} flex-row items-center`}
              >
                <Text class={chosenTitle() !== undefined ? "text-sm text-foreground" : "text-sm text-muted-foreground"}>
                  {chosenTitle() ?? example() ?? ""}
                </Text>
              </View>
            }
            popupClass="rounded-(--radius) border border-border bg-card p-1"
            itemClass="min-h-[36px] justify-center rounded px-2 text-sm text-foreground focus:bg-muted selected:bg-primary selected:text-primary-foreground"
            onChange={(event: { value: string | null }) => {
              draft.set(name(), event.value ?? "");
            }}
          />
        </If>

        <If when={control() === "date"}>
          <DatePicker
            testID={props.testId}
            value={datePart()}
            open={dateOpen()}
            onOpenChange={(event: { open: boolean }) => dateOpen.set(event.open)}
            cleanable={true}
            accessibilityLabel={accessibleName()}
            popupClass="rounded-(--radius) border border-border bg-card p-3"
            headerClass="flex-row items-center justify-between pb-2"
            bodyClass="gap-1"
            rowClass="flex-row gap-1"
            itemClass="min-h-[36px] min-w-[36px] items-center justify-center rounded text-sm text-foreground hover:bg-muted selected:bg-primary selected:text-primary-foreground"
            trigger={
              <View
                testID={`${props.testId}:trigger`}
                class={`min-h-[44px] flex-row items-center rounded-(--radius) border ${borderClass()} bg-background px-3 py-2`}
              >
                <Text class={datePart() !== null ? "text-sm text-foreground" : "text-sm text-muted-foreground"}>
                  {datePart() ?? example() ?? "YYYY-MM-DD"}
                </Text>
              </View>
            }
            onChange={(event: { value: unknown }) => {
              draft.set(name(), typeof event.value === "string" ? event.value : "");
            }}
          />
        </If>

        <If when={fileInput()}>
          <View class="gap-1">
            <Button
              testID={`${props.testId}:pick`}
              accessibilityLabel={accessibleName()}
              disabled={sendingFile()}
              class={BUTTON_CLASS.secondary}
              onPress={pickFile}
            >
              <Text class={BUTTON_TEXT_CLASS.secondary}>{accessibleName()}</Text>
            </Button>
            <If when={sendingFile()}>
              <Text
                testID={`${props.testId}:sending`}
                class="text-xs text-muted-foreground"
              >
                {options.translate("file.on_its_way")}
              </Text>
            </If>
            <If when={!sendingFile() && pickedName() !== undefined}>
              <Text testID={`${props.testId}:name`} class="text-xs text-muted-foreground">
                {pickedName() ?? ""}
              </Text>
            </If>
          </View>
        </If>

        <If
          when={
            !fileInput() &&
            control() !== "select" &&
            control() !== "date" &&
            control() !== "flag" &&
            control() !== "records"
          }
        >
          <View class="gap-1">
            <Input
              testID={props.testId}
              value={asText(current())}
              placeholder={
                example() ?? (control() === "datetime" ? "YYYY-MM-DDTHH:MM" : undefined)
              }
              multiline={control() === "multiline"}
              masked={control() === "password"}
              autoComplete={autofill()}
              keyboardType={keyboardType()}
              autoCapitalize={control() === "email" || control() === "password" ? "none" : undefined}
              autoCorrect={control() === "email" || control() === "password" ? false : undefined}
              class={boxClass()}
              accessibilityLabel={accessibleName()}
              accessibilityState={error() !== undefined ? { invalid: true } : undefined}
              onChange={(event) => changeText(event.value)}
            />
            <If when={suggestions().length > 0}>
              <View
                testID={`${props.testId}:suggestions`}
                role="list"
                accessibilityLabel={accessibleName()}
                class="gap-1 rounded-(--radius) border border-border bg-card p-1"
              >
                <Each of={suggestions()} key={(suggestion) => suggestion}>
                  {(suggestion) => (
                    <Button
                      testID={`${props.testId}:suggestion:${suggestion()}`}
                      accessibilityLabel={suggestion()}
                      class="min-h-[36px] justify-center rounded px-2 hover:bg-muted focus-visible:outline-2"
                      onPress={() => pickSuggestion(suggestion())}
                    >
                      <Text class="text-sm text-foreground">{suggestion()}</Text>
                    </Button>
                  )}
                </Each>
              </View>
            </If>
          </View>
        </If>

        <If when={error() !== undefined}>
          <Text
            testID={`${props.testId}:error`}
            role="alert"
            class="text-xs text-destructive"
          >
            {error() ?? ""}
          </Text>
        </If>
      </View>
      </If>
    );
  };
}
