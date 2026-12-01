/**
 * The pure part of the xlarge `Field` draft-with-the-assistant button.
 *
 * A `Field` with the literal `draft: true` asks `agents.draft` with the words
 * typed in its box, the field translated label as `purpose`, and the
 * enclosing `Form` submit action as `for` (`""` outside a form). Its answer
 * fills the draft when it carries a text `text`; a refused ask shows its `code`
 * with `params`. Every other answer changes nothing.
 *
 * This module reads those shapes; `Field.tsx` owns the button, the ask and the
 * drawing.
 */

function scalarText(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  return typeof value === "string" ? value : String(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** What a `Field` with `draft: true` asks when its button is pressed. */
export interface FieldDraftAsk {
  /** The trimmed words typed in the box. */
  readonly ask: string;
  /** The field translated label. */
  readonly purpose: string;
  /** The enclosing `Form` submit action, or `""` outside a form. */
  readonly for: string;
}

/**
 * The ask a press sends, or `undefined` while the box holds only whitespace:
 * xlarge asks nothing then and says the field needs words.
 */
export function draftAsk(
  box: unknown,
  purpose: string,
  submit: string | undefined,
): FieldDraftAsk | undefined {
  const ask = scalarText(box).trim();
  if (ask === "") {
    return undefined;
  }
  return { ask, purpose, for: submit ?? "" };
}

/** What an answer to the draft ask does: fill the box, or show a refusal. */
export type FieldDraftOutcome =
  | { readonly kind: "fill"; readonly text: string }
  | {
      readonly kind: "refusal";
      readonly code: string;
      readonly params?: unknown;
    };

/**
 * Reads an answer into what the field does: a text `text` fills the draft; a
 * refused ask (`refused`) with a text `code` shows that code and its `params`;
 * anything else changes nothing.
 */
export function draftOutcome(
  answer: unknown,
  refused: boolean,
): FieldDraftOutcome | undefined {
  if (!isRecord(answer)) {
    return undefined;
  }
  if (refused) {
    const code = answer["code"];
    if (typeof code !== "string" || code.length === 0) {
      return undefined;
    }
    return Object.prototype.hasOwnProperty.call(answer, "params")
      ? { kind: "refusal", code, params: answer["params"] }
      : { kind: "refusal", code };
  }
  const text = answer["text"];
  return typeof text === "string" ? { kind: "fill", text } : undefined;
}
