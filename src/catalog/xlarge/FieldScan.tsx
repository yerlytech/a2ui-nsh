/**
 * The scan view a `Field` with the literal `scan: true` draws below its box
 * when the host gives the `scan` option.
 *
 * The host owns the camera: pressing the scan button calls `scan({ signal })`,
 * shows the muted `shell.text.scan` line and a Cancel button that aborts the
 * signal, fills the draft with a non-empty answer as typing would (never
 * submitting), and shows `shell.text.no_camera` after a rejection until the
 * next press. Unmounting aborts a wait in flight. The pure decisions live in
 * `field_scan.ts`.
 */

import { Canvas, Path2D, Text, View, cleanup, signal, token, type JSX } from "nsh";
import { Button } from "nsh/base";
import { BASIC_ICON_PATHS } from "../basic/icon_paths";
import { BUTTON_CLASS, BUTTON_TEXT_CLASS } from "./ask";
import type { ScanCode } from "./context";
import { scanOutcome, type ScanReply } from "./field_scan";
import type { Translate } from "./model";

const ICON_SIZE = 18;
const ICON_VIEWBOX = 24;

export interface FieldScanProps {
  /** The test id of the field; the scan pieces hang below it. */
  readonly testId: string;
  /** The host camera; absent means the button is never drawn. */
  readonly scan: ScanCode | undefined;
  /** Turns xlarge i18n codes into words. */
  readonly translate: Translate;
  /** Puts an answered code in the field draft as typing would. */
  readonly onFill: (code: string) => void;
}

export function FieldScan(props: FieldScanProps): JSX.Element {
  const waiting = signal(false);
  const refused = signal<string | undefined>(undefined);
  let current: AbortController | undefined;

  const close = (): void => {
    current = undefined;
    waiting.set(false);
  };

  const start = (): void => {
    const scan = props.scan;
    if (scan === undefined || waiting()) {
      return;
    }
    const controller = new AbortController();
    current = controller;
    refused.set(undefined);
    waiting.set(true);
    void (async () => {
      let reply: ScanReply;
      try {
        const code = await scan({ signal: controller.signal });
        reply = controller.signal.aborted
          ? { kind: "aborted" }
          : { kind: "answer", code };
      } catch {
        reply = { kind: "refused" };
      }
      // A Cancel, a newer press or unmounting already closed this wait.
      if (current !== controller) {
        return;
      }
      close();
      const outcome = scanOutcome(reply);
      if (outcome.kind === "fill") {
        props.onFill(outcome.code);
        return;
      }
      if (outcome.kind === "refused") {
        refused.set(props.translate("shell.text.no_camera"));
      }
    })();
  };

  const cancel = (): void => {
    if (current !== undefined) {
      current.abort();
    }
    close();
  };

  cleanup(() => {
    if (current !== undefined) {
      current.abort();
    }
    current = undefined;
  });

  const scanIcon = BASIC_ICON_PATHS["search"];

  return (
    <View class="gap-1">
      <If when={!waiting()}>
        <Button
          testID={props.testId}
          accessibilityLabel={props.translate("shell.action.scan")}
          class={BUTTON_CLASS.secondary}
          onPress={start}
        >
          <If when={scanIcon !== undefined}>
            <Canvas
              style={{ width: ICON_SIZE, height: ICON_SIZE }}
              accessibilityElementsHidden={true}
              importantForAccessibility="no-hide-descendants"
              draw={(cx, size) => {
                if (scanIcon === undefined) {
                  return;
                }
                const width = size.width > 0 ? size.width : ICON_SIZE;
                const height = size.height > 0 ? size.height : ICON_SIZE;
                cx.save();
                cx.scale(width / ICON_VIEWBOX, height / ICON_VIEWBOX);
                cx.fillStyle = token("secondary-foreground");
                cx.fill(new Path2D(scanIcon), "evenodd");
                cx.restore();
              }}
            />
          </If>
          <Text class={BUTTON_TEXT_CLASS.secondary}>
            {props.translate("shell.action.scan")}
          </Text>
        </Button>
      </If>
      <If when={waiting()}>
        <View class="gap-1">
          <Text
            testID={`${props.testId}:waiting`}
            accessibilityLiveRegion="polite"
            class="text-xs text-muted-foreground"
          >
            {props.translate("shell.text.scan")}
          </Text>
          <Button
            testID={`${props.testId}:cancel`}
            accessibilityLabel={props.translate("action.cancel")}
            class={BUTTON_CLASS.secondary}
            onPress={cancel}
          >
            <Text class={BUTTON_TEXT_CLASS.secondary}>
              {props.translate("action.cancel")}
            </Text>
          </Button>
        </View>
      </If>
      <If when={refused() !== undefined}>
        <Text
          testID={`${props.testId}:error`}
          role="alert"
          class="text-xs text-destructive"
        >
          {refused() ?? ""}
        </Text>
      </If>
    </View>
  );
}
