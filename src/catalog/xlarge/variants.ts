/**
 * The pure part of the xlarge `Form` variant picker (xlarge spec 187).
 *
 * `variantChoices` names an action the form asks with `{ code }`; its answer
 * either says the code already is one variant (`direct: true`) or lists the
 * variants to pick under `variantLabel`, with `variantPrompt`. A refusal whose
 * `code` is the form `variantError` opens the same picker from
 * `params.choices`, a list or the JSON text of one. A picked variant `code`
 * replaces the draft value under `variantField` in the submit values.
 *
 * This module reads those shapes and applies a pick; `Form.tsx` owns the ask,
 * the pause, and the drawing.
 */

/** One variant a person can pick: the code sent and the label shown. */
export interface VariantChoice {
  readonly code: string;
  readonly label: string;
}

/** What an answer says: direct (no picker) or the rows to offer. */
export interface VariantAnswer {
  readonly direct: boolean;
  readonly rows: readonly VariantChoice[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasText(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

function choiceOf(raw: unknown): VariantChoice | undefined {
  if (!isRecord(raw) || !hasText(raw["code"]) || !hasText(raw["label"])) {
    return undefined;
  }
  return { code: raw["code"], label: raw["label"] };
}

/**
 * The usable variant rows in `raw`, in order: a list, or the JSON text of one.
 * A row missing a non-empty text `code` or `label` is dropped, as is anything
 * that is not a row. Anything else is no rows.
 */
export function variantRows(raw: unknown): readonly VariantChoice[] {
  let value = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(value)) {
    return [];
  }
  const rows: VariantChoice[] = [];
  for (const entry of value) {
    const choice = choiceOf(entry);
    if (choice !== undefined) {
      rows.push(choice);
    }
  }
  return rows;
}

/**
 * What a successful answer says, or `undefined` when it is not an object. A
 * literal `direct: true` says the code already is one variant and offers no
 * rows; otherwise rows come from `variants` and malformed ones are dropped.
 */
export function variantAnswer(answer: unknown): VariantAnswer | undefined {
  if (!isRecord(answer)) {
    return undefined;
  }
  if (answer["direct"] === true) {
    return { direct: true, rows: [] };
  }
  return { direct: false, rows: variantRows(answer["variants"]) };
}

/**
 * The rows a refusal offers, or `undefined` when it is not the refusal the
 * form asked for: `refusal.code` must equal `code`, and `params.choices` is a
 * list or the JSON text of one. A matching refusal without usable rows has
 * no rows, so the picker stays shut.
 */
export function variantRefusalChoices(
  refusal: unknown,
  code: string | undefined,
): readonly VariantChoice[] | undefined {
  if (code === undefined || !isRecord(refusal) || refusal["code"] !== code) {
    return undefined;
  }
  const params = refusal["params"];
  if (!isRecord(params)) {
    return undefined;
  }
  return variantRows(params["choices"]);
}

/**
 * The submit values with `choice.code` under `field`, or `values` unchanged
 * when no variant is picked. Other values are kept as they are.
 */
export function applyVariantPick(
  values: Readonly<Record<string, unknown>>,
  field: string,
  choice: VariantChoice | undefined,
): Readonly<Record<string, unknown>> {
  if (choice === undefined) {
    return values;
  }
  return { ...values, [field]: choice.code };
}
