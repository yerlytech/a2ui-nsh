/**
 * The pure part of the xlarge `Field` rich-text box (`input: "html"`).
 *
 * The box holds HTML: what the `RichEditor` serializes is the draft, and a
 * document whose text is only whitespace holds `""` rather than a leftover
 * empty paragraph or `<br>`. A typed link address is accepted only when it is
 * an `https://` address with no whitespace, as the web address rule for links;
 * everything else links nothing.
 *
 * The drawing lives in `FieldHtml.tsx`; these decisions are tested on their
 * own.
 */

/** The draft value for a serialized editor document and its plain text. */
export function draftHtml(html: string, text: string): string {
  return text.trim().length === 0 ? "" : html;
}

/** The address a typed link may use, or `undefined` when it is refused. */
export function linkAddress(value: string): string | undefined {
  return /^https:\/\/\S+$/.test(value) ? value : undefined;
}
