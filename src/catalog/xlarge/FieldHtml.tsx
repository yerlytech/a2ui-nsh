/**
 * The rich-text box a xlarge `Field` with `input: "html"` draws.
 *
 * The box is a `RichEditor` holding the draft HTML: bold, italic and link
 * buttons above it are named by `fields.html.bold`, `fields.html.italic` and
 * `fields.html.link`. The link button opens a small named address box (no
 * window.prompt on Native Shell) with Apply and Cancel; Apply takes only an
 * `https://` address with no whitespace and links nothing otherwise. What the
 * editor serializes is the draft, and whitespace-only text is `""`.
 *
 * A draft value written from outside replaces the document; the value this box
 * itself wrote is skipped, so typing never moves the caret.
 *
 * The pure decisions live in `field_html.ts`.
 */

import { Text, View, cleanup, computed, effect, signal, type JSX } from "nsh";
import {
  Button,
  Input,
  RichEditor,
  createRichEditor,
  setMark,
  starterSchema,
  toggleMark,
} from "nsh/base";
import { BUTTON_CLASS, BUTTON_TEXT_CLASS } from "./ask";
import { draftHtml, linkAddress } from "./field_html";
import type { Translate } from "./model";

export interface FieldHtmlProps {
  /** The field test id; the box itself and its pieces hang off it. */
  readonly testId: string;
  /** The draft HTML now: the typed value, or the field fallback. */
  readonly readValue: () => string;
  /** The field label, the box accessible name. */
  readonly label: string;
  /** The field error is showing: draw the box as invalid. */
  readonly invalid: boolean;
  readonly translate: Translate;
  /** Puts the serialized document in the field draft. */
  readonly onChange: (html: string) => void;
}

export function FieldHtml(props: FieldHtmlProps): JSX.Element {
  const t = props.translate;
  const opening = props.readValue();
  const schema = starterSchema();
  const editor = createRichEditor({
    schema,
    content: opening.length > 0 ? opening : "<p></p>",
    format: "html",
  });
  let lastPublished = draftHtml(editor.getHTML(), editor.getText());
  const linkOpen = signal(false);
  const address = signal("");

  const publish = (): void => {
    const html = draftHtml(editor.getHTML(), editor.getText());
    lastPublished = html;
    props.onChange(html);
  };

  const format = (mark: "bold" | "italic"): void => {
    editor.run(toggleMark(mark));
    publish();
  };

  // A value this box did not write comes from outside: replace the document.
  // Its own writes match `lastPublished`, so they never move the caret.
  effect(() => {
    const next = props.readValue();
    if (next === lastPublished) {
      return;
    }
    lastPublished = next;
    editor.setContent(next.length > 0 ? next : "<p></p>", "html");
  });

  const openLink = (): void => {
    address.set("");
    linkOpen.set(true);
  };

  const applyLink = (): void => {
    const href = linkAddress(address());
    linkOpen.set(false);
    if (href === undefined) {
      return;
    }
    editor.run(setMark("link", { href }));
    publish();
  };

  cleanup(() => editor.dispose());

  const boxClass = computed(
    () =>
      `w-full min-h-[88px] rounded-(--radius) border bg-background px-3 py-2 text-sm text-foreground ${
        props.invalid ? "border-destructive" : "border-input focus:border-primary"
      } focus-visible:outline-2`,
  );

  return (
    <View class="gap-1">
      <View class="flex-row gap-1">
        <Button
          testID={`${props.testId}:bold`}
          accessibilityLabel={t("fields.html.bold")}
          class={BUTTON_CLASS.secondary}
          onPress={() => format("bold")}
        >
          <Text class={BUTTON_TEXT_CLASS.secondary}>{t("fields.html.bold")}</Text>
        </Button>
        <Button
          testID={`${props.testId}:italic`}
          accessibilityLabel={t("fields.html.italic")}
          class={BUTTON_CLASS.secondary}
          onPress={() => format("italic")}
        >
          <Text class={BUTTON_TEXT_CLASS.secondary}>{t("fields.html.italic")}</Text>
        </Button>
        <Button
          testID={`${props.testId}:link`}
          accessibilityLabel={t("fields.html.link")}
          class={BUTTON_CLASS.secondary}
          onPress={openLink}
        >
          <Text class={BUTTON_TEXT_CLASS.secondary}>{t("fields.html.link")}</Text>
        </Button>
      </View>

      <If when={linkOpen()}>
        <View class="gap-1 rounded-(--radius) border border-border bg-card p-2">
          <Input
            testID={`${props.testId}:link:address`}
            value={address()}
            placeholder="https://"
            autoCapitalize="none"
            autoCorrect={false}
            submitBehavior="submit"
            accessibilityLabel={t("fields.html.link")}
            class="min-h-[44px] w-full rounded-(--radius) border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-primary"
            onChange={(event) => address.set(event.value)}
            onSubmit={applyLink}
          />
          <View class="flex-row gap-1">
            <Button
              testID={`${props.testId}:link:apply`}
              accessibilityLabel={t("action.apply")}
              class={BUTTON_CLASS.secondary}
              onPress={applyLink}
            >
              <Text class={BUTTON_TEXT_CLASS.secondary}>{t("action.apply")}</Text>
            </Button>
            <Button
              testID={`${props.testId}:link:cancel`}
              accessibilityLabel={t("action.cancel")}
              class={BUTTON_CLASS.secondary}
              onPress={() => linkOpen.set(false)}
            >
              <Text class={BUTTON_TEXT_CLASS.secondary}>{t("action.cancel")}</Text>
            </Button>
          </View>
        </View>
      </If>

      <RichEditor
        testID={props.testId}
        editor={editor}
        accessibilityLabel={props.label}
        class={boxClass()}
        onChange={publish}
      />
    </View>
  );
}
