/**
 * The pure part of the xlarge `Field` scan button.
 *
 * A `Field` with the literal `scan: true` draws a scan button only when the
 * host gives the `scan` option: the host owns the camera, so a missing option
 * means the browser would not have one. A non-empty answer fills the draft as
 * typing would, a cancelled or aborted scan changes nothing, and a rejection
 * means no camera was available. `Field.tsx` owns the button, the wait and
 * the drawing.
 */

/** Whether a field draws its scan button: the property and the host option. */
export function fieldScans(scan: unknown, hasScanner: boolean): boolean {
  return hasScanner && scan === true;
}

/** How a settled host scan is read. */
export type ScanReply =
  | { readonly kind: "answer"; readonly code: string | null }
  | { readonly kind: "aborted" }
  | { readonly kind: "refused" };

/** What a settled scan does: fill the draft, change nothing, or show a refusal. */
export type ScanOutcome =
  | { readonly kind: "fill"; readonly code: string }
  | { readonly kind: "nothing" }
  | { readonly kind: "refused" };

/**
 * Reads a settled scan: a non-empty answer fills the draft; `null`, an empty
 * answer or an abort changes nothing; a rejection means no camera was
 * available.
 */
export function scanOutcome(reply: ScanReply): ScanOutcome {
  if (reply.kind === "aborted") {
    return { kind: "nothing" };
  }
  if (reply.kind === "refused") {
    return { kind: "refused" };
  }
  return typeof reply.code === "string" && reply.code.length > 0
    ? { kind: "fill", code: reply.code }
    : { kind: "nothing" };
}
