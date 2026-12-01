import { describe, expect, test } from "nsh/test";
import {
  actionContext,
  onceContext,
  onceKey,
  appendUnit,
  bindingPath,
  boardCardTitle,
  boardColumnLabel,
  boardColumns,
  boardMoveBody,
  arrangeContext,
  arrangeField,
  arrangeFieldRows,
  arrangeFieldsSummary,
  arrangeMoved,
  arrangeRows,
  arrangeText,
  moveArrangeField,
  setArrangeFieldShown,
  askStep,
  buttonVariant,
  moveItem,
  newArrangeItem,
  patchArrangeItem,
  opensContext,
  stepName,
  stepsAnswer,
  wizardStep,
  calendarMonth,
  calendarPeriod,
  cardHeading,
  cardStateText,
  cardStateTone,
  chartHeadline,
  chartKind,
  chartPoints,
  conversationAround,
  conversationMessages,
  lastOfMonth,
  pieShares,
  sumDecimals,
  draftLines,
  draftNames,
  previewBody,
  literalContext,
  changeDirection,
  changePercent,
  changeTone,
  cellTone,
  chequeLeafRows,
  columnWeights,
  detailEntries,
  encodeQr,
  eventPayload,
  metricText,
  detailEditContext,
  sameValue,
  autofillOf,
  fieldControl,
  fieldOptions,
  fieldKeyboardType,
  fillParams,
  formatAmount,
  formatCell,
  formatKurus,
  formatRange,
  heldValues,
  messageText,
  missingRequired,
  recordRowsPath,
  reedSolomonRemainder,
  screenAction,
  suggestQuery,
  suggestionItems,
  tableColumns,
  textTone,
  type QrMatrix,
} from "./model";

const upper = (code: string): string => code.toUpperCase();

/** The 15 format bits of the copy around the top-left finder. */
function formatBitsTopLeft(qr: QrMatrix): number {
  const cells: [number, number][] = [];
  for (let i = 0; i <= 5; i++) cells.push([8, i]);
  cells.push([8, 7], [8, 8], [7, 8]);
  for (let i = 9; i < 15; i++) cells.push([14 - i, 8]);
  return cells.reduce((bits, [x, y], i) => bits | ((qr.rows[y]![x]! ? 1 : 0) << i), 0);
}

/** The 15 format bits of the split copy (top-right row, bottom-left column). */
function formatBitsSplit(qr: QrMatrix): number {
  let bits = 0;
  for (let i = 0; i < 8; i++) bits |= (qr.rows[8]![qr.size - 1 - i]! ? 1 : 0) << i;
  for (let i = 8; i < 15; i++) bits |= (qr.rows[qr.size - 15 + i]![8]! ? 1 : 0) << i;
  return bits;
}

/** Reads a version-1 code back: unmask by its format bits, then walk the zigzag. */
function readVersion1(qr: QrMatrix): number[] {
  const size = qr.size;
  const mask = ((formatBitsTopLeft(qr) ^ 0x5412) >>> 10) & 0b111;
  const isFunction = (x: number, y: number): boolean =>
    (x < 9 && y < 9) || (x >= size - 8 && y < 9) || (x < 9 && y >= size - 8) || x === 6 || y === 6;
  const masks = [
    (x: number, y: number) => (x + y) % 2 === 0,
    (_x: number, y: number) => y % 2 === 0,
    (x: number) => x % 3 === 0,
    (x: number, y: number) => (x + y) % 3 === 0,
    (x: number, y: number) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
    (x: number, y: number) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x: number, y: number) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
    (x: number, y: number) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
  ];
  const bits: number[] = [];
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const y = ((right + 1) & 2) === 0 ? size - 1 - vert : vert;
        if (!isFunction(x, y)) {
          bits.push((qr.rows[y]![x]! !== masks[mask]!(x, y)) ? 1 : 0);
        }
      }
    }
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(bits.slice(i, i + 8).reduce((b, bit) => (b << 1) | bit, 0));
  }
  return bytes;
}

function finderAt(qr: QrMatrix, left: number, top: number): boolean {
  for (let dy = 0; dy < 7; dy++) {
    for (let dx = 0; dx < 7; dx++) {
      const ring = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
      if (qr.rows[top + dy]![left + dx] !== (ring !== 2)) return false;
    }
  }
  return true;
}

describe("xlarge catalog model", () => {
  test("maps every input kind to a control, unknown kinds to text", () => {
    expect(fieldControl("text")).toBe("text");
    expect(fieldControl("note")).toBe("multiline");
    expect(fieldControl("email")).toBe("email");
    expect(fieldControl("password")).toBe("password");
    expect(fieldControl("money")).toBe("number");
    expect(fieldControl("kurus")).toBe("number");
    expect(fieldControl("number")).toBe("number");
    expect(fieldControl("decimal")).toBe("number");
    expect(fieldControl("date")).toBe("date");
    expect(fieldControl("datetime")).toBe("datetime");
    expect(fieldControl("choice")).toBe("select");
    expect(fieldControl("record")).toBe("select");
    expect(fieldControl("flag")).toBe("flag");
    expect(fieldControl("records")).toBe("records");
    expect(fieldControl("file")).toBe("file");
    expect(fieldControl("barcode")).toBe("text");
    expect(fieldControl(undefined)).toBe("text");
  });

  test("each known autofill word is the Input hint", () => {
    expect(autofillOf("username")).toBe("username");
    expect(autofillOf("current-password")).toBe("current-password");
    expect(autofillOf("new-password")).toBe("new-password");
    expect(autofillOf("one-time-code")).toBe("one-time-code");
  });

  test("an unknown or absent autofill word adds no hint", () => {
    expect(autofillOf("email")).toBeUndefined();
    expect(autofillOf("Username")).toBeUndefined();
    expect(autofillOf("")).toBeUndefined();
    expect(autofillOf(undefined)).toBeUndefined();
    expect(autofillOf(null)).toBeUndefined();
  });

  test("one-time-code gets the number keypad whatever the input", () => {
    expect(fieldKeyboardType("text", "one-time-code")).toBe("decimal-pad");
    expect(fieldKeyboardType("multiline", "one-time-code")).toBe("decimal-pad");
    expect(fieldKeyboardType("email", "one-time-code")).toBe("decimal-pad");
    expect(fieldKeyboardType("number", undefined)).toBe("decimal-pad");
    expect(fieldKeyboardType("email", "username")).toBe("email-address");
    expect(fieldKeyboardType("text", "username")).toBe("default");
  });

  test("choice options translate through optionPrefix", () => {
    expect(
      fieldOptions({ input: "choice", options: ["active", "won"], optionPrefix: "crm.state." }, undefined, upper),
    ).toEqual([
      { value: "active", title: "CRM.STATE.ACTIVE" },
      { value: "won", title: "CRM.STATE.WON" },
    ]);
    expect(fieldOptions({ input: "choice", options: ["a"] }, undefined, upper)).toEqual([
      { value: "a", title: "a" },
    ]);
  });

  test("choice optionsAt reads its list as values and shown text", () => {
    expect(
      fieldOptions({ input: "choice", optionsAt: ["open", "closed"], optionPrefix: "st." }, undefined, upper),
    ).toEqual([
      { value: "open", title: "ST.OPEN" },
      { value: "closed", title: "ST.CLOSED" },
    ]);
  });

  test("choice optionsAt with an empty or missing list gives no options", () => {
    expect(fieldOptions({ input: "choice", optionsAt: [] }, undefined, upper)).toEqual([]);
    expect(fieldOptions({ input: "choice", optionsAt: undefined }, undefined, upper)).toEqual([]);
    expect(fieldOptions({ input: "choice", optionsAt: null }, undefined, upper)).toEqual([]);
  });

  test("choice optionsAt wins over inline options", () => {
    expect(
      fieldOptions({ input: "choice", optionsAt: ["dynamic"], options: ["inline"] }, undefined, upper),
    ).toEqual([{ value: "dynamic", title: "dynamic" }]);
    expect(
      fieldOptions({ input: "choice", optionsAt: undefined, options: ["inline"] }, undefined, upper),
    ).toEqual([]);
  });

  test("suggest asks only for a trimmed query of at least three characters", () => {
    expect(suggestQuery("ab")).toBe(undefined);
    expect(suggestQuery("  ab  ")).toBe(undefined);
    expect(suggestQuery("abc")).toBe("abc");
    expect(suggestQuery("  Forklift  ")).toBe("Forklift");
  });

  test("suggestionItems reads the answer as a list of nonempty text", () => {
    expect(suggestionItems(["Ada", "", 7])).toEqual(["Ada", "7"]);
    expect(suggestionItems({ suggestions: ["Grace", null] })).toEqual(["Grace"]);
    expect(suggestionItems({ other: [] })).toEqual([]);
  });

  test("record options read value/show keys from rows, skipping rows without a value", () => {
    const rows = [{ id: "p1", name: "acme" }, { name: "no id" }, "junk", { id: 7, name: "beta" }];
    expect(fieldOptions({ input: "record", value: "id", show: "name" }, rows, upper)).toEqual([
      { value: "p1", title: "acme" },
      { value: "7", title: "beta" },
    ]);
    // An empty optionPrefix still marks the shown value as a code.
    expect(
      fieldOptions({ input: "record", value: "id", show: "name", optionPrefix: "" }, [{ id: "x", name: "crm.pipeline.sales" }], upper),
    ).toEqual([{ value: "x", title: "CRM.PIPELINE.SALES" }]);
    expect(fieldOptions({ input: "record" }, undefined, upper)).toEqual([]);
  });

  test("record rows path escapes the key as one pointer segment", () => {
    expect(recordRowsPath("partners.list")).toBe("/partners.list");
    expect(recordRowsPath("a/b~c")).toBe("/a~1b~0c");
    expect(recordRowsPath("")).toBe(undefined);
    expect(recordRowsPath(3)).toBe(undefined);
  });

  test("held values use defaults for blanks and drop what is still blank", () => {
    const fields = [
      { name: "title", required: true, fallback: undefined },
      { name: "state", required: false, fallback: "active" },
      { name: "note", required: false, fallback: undefined },
    ];
    expect(heldValues(fields, { title: "Deal", note: "" })).toEqual({ title: "Deal", state: "active" });
    expect(heldValues(fields, { state: "won" })).toEqual({ state: "won" });
    expect(missingRequired(fields, { title: "" })).toEqual(["title"]);
    expect(missingRequired(fields, { title: "x" })).toEqual([]);
    expect(missingRequired([{ name: "k", required: true, fallback: "d" }], {})).toEqual([]);
  });

  test("amounts keep their digits and never pass through a float", () => {
    expect(formatAmount("25000")).toBe("25,000.00");
    expect(formatAmount("1234567.5")).toBe("1,234,567.50");
    expect(formatAmount("-0.125")).toBe("-0.125");
    expect(formatAmount("12345678901234567890.01")).toBe("12,345,678,901,234,567,890.01");
    expect(formatAmount(42)).toBe("42.00");
    expect(formatAmount("n/a")).toBe("n/a");
  });

  test("cells follow format and enumPrefix", () => {
    expect(formatCell("2026-11-20T09:15:00Z", { format: "date" }, upper)).toBe("2026-11-20");
    expect(formatCell("2026-11-20T09:15:00Z", { format: "datetime" }, upper)).toBe("2026-11-20 09:15");
    expect(formatCell("9.5", { format: "money" }, upper)).toBe("9.50");
    expect(formatCell(true, { format: "flag" }, upper)).toBe("✓");
    expect(formatCell(false, { format: "flag" }, upper)).toBe("✗");
    expect(formatCell(["a", "b"], { format: "list" }, upper)).toBe("a, b");
    expect(formatCell("crm.stage.new", { enumPrefix: "" }, upper)).toBe("CRM.STAGE.NEW");
    expect(formatCell(null, { format: "date" }, upper)).toBe("");
    expect(formatCell(3, {}, upper)).toBe("3");
    expect(formatCell("2026-11-20", { format: "month_day" }, upper)).toBe("11-20");
    expect(formatCell("1987-02-03T00:00:00Z", { format: "month_day" }, upper)).toBe("02-03");
    expect(formatCell("soon", { format: "month_day" }, upper)).toBe("soon");
    expect(formatCell("1234567.5", { format: "number" }, upper)).toBe("1,234,567.5");
    expect(formatCell(1204, { format: "number" }, upper)).toBe("1,204");
    expect(formatCell("1250", { format: "kurus" }, upper)).toBe("12.50");
    expect(formatCell(7, { format: "rating" }, upper)).toBe("7");
  });

  test("range cells read both ends, either end, or neither, from the text", () => {
    expect(formatRange("1.5", "9.5")).toBe("1.50 – 9.50");
    expect(formatRange("0", null)).toBe("≥ 0.00");
    expect(formatRange(null, "12")).toBe("≤ 12.00");
    expect(formatRange(null, undefined)).toBe("");
    expect(formatRange("", "")).toBe("");
    expect(formatRange("soon", "later")).toBe("soon – later");
  });

  test("a unit follows non-empty text, one space apart; either empty side adds nothing", () => {
    expect(appendUnit("7.20", "kg")).toBe("7.20 kg");
    expect(appendUnit("", "kg")).toBe("");
    expect(appendUnit("7.20", "")).toBe("7.20");
    expect(appendUnit("7.20", null)).toBe("7.20");
    expect(appendUnit("7.20", " kg ")).toBe("7.20 kg");
  });

  test("a tone is picked by value or toneField, only with text; unknown draws plain", () => {
    const column = { tones: { no_spec: "neutral", out_of_spec: "danger" } };
    expect(cellTone("out_of_spec", "Out", column, {})).toBe("danger");
    expect(cellTone("not_listed", "Out", column, {})).toBeUndefined();
    expect(cellTone("out_of_spec", "", column, {})).toBeUndefined();
    const byField = { tones: { high: "warning", out_of_spec: "danger" }, toneField: "priority" };
    expect(cellTone("out_of_spec", "Out", byField, { priority: "high" })).toBe("warning");
    expect(cellTone("high", "Out", byField, {})).toBeUndefined();
  });

  test("kurus are whole minor units drawn as major units, from the text", () => {
    expect(formatKurus("1250")).toBe("12.50");
    expect(formatKurus("-5")).toBe("-0.05");
    expect(formatKurus("0")).toBe("0.00");
    expect(formatKurus("-0")).toBe("0.00");
    expect(formatKurus("7")).toBe("0.07");
    expect(formatKurus("100")).toBe("1.00");
    expect(formatKurus("123456789")).toBe("1,234,567.89");
    expect(formatKurus("00042")).toBe("0.42");
    expect(formatKurus("12345678901234567890123")).toBe("123,456,789,012,345,678,901.23");
    expect(formatKurus(1250)).toBe("12.50");
    expect(formatKurus("12.5")).toBe("12.5");
    expect(formatKurus("n/a")).toBe("n/a");
  });

  test("columns drop entries without a field", () => {
    expect(
      tableColumns([{ field: "title", label: "l", grow: true }, { label: "no field" }, "x", { field: "amount", format: "money" }]),
    ).toEqual([
      { field: "title", label: "l", format: undefined, enumPrefix: undefined, grow: true },
      { field: "amount", label: "amount", format: "money", enumPrefix: undefined, grow: false },
    ]);
    expect(tableColumns(undefined)).toEqual([]);
  });

  test("event payload escapes @ keys so literals are never read as bindings", () => {
    expect(eventPayload("save", { a: 1, nested: { "@path": "/x" } })).toEqual({
      event: { name: "save", context: { a: 1, nested: { "@@path": "/x" } } },
    });
  });

  test("button variants: only primary is primary, unknown or missing ones plain", () => {
    expect(buttonVariant("primary")).toBe("primary");
    expect(buttonVariant("danger")).toBe("danger");
    expect(buttonVariant("destructive")).toBe("danger");
    expect(buttonVariant("secondary")).toBe("secondary");
    expect(buttonVariant("ghost")).toBe("secondary");
    expect(buttonVariant("bad")).toBe("secondary");
    expect(buttonVariant("sparkly")).toBe("secondary");
    expect(buttonVariant(undefined)).toBe("secondary");
  });

  test("a literal context is copied as given; anything else is empty", () => {
    const given = { id: "d1", amount: "25000.50" };
    const copy = literalContext(given);
    expect(copy).toEqual(given);
    expect(copy === given).toBe(false);
    expect(literalContext({ "@@note": "x", nested: [{ "@@path": "/y" }] })).toEqual({
      "@note": "x",
      nested: [{ "@path": "/y" }],
    });
    expect(eventPayload("save", literalContext({ "@@note": "x" }))).toEqual({
      event: { name: "save", context: { "@@note": "x" } },
    });
    expect(literalContext(undefined)).toEqual({});
    expect(literalContext(["a"])).toEqual({});
    expect(literalContext("x")).toEqual({});
  });

  test("the ask flow: confirm asks first, only yes sends, cancel sends nothing", () => {
    expect(askStep("press", false)).toEqual({ asking: false, send: true });
    expect(askStep("press", true)).toEqual({ asking: true, send: false });
    expect(askStep("yes", true)).toEqual({ asking: false, send: true });
    expect(askStep("cancel", true)).toEqual({ asking: false, send: false });
  });

  test("Preview: draft names, the body once every named field holds a value, lines as typed", () => {
    const names = draftNames(["title", "amount", 3, "", null, { field: "x" }]);
    expect(names).toEqual(["title", "amount"]);
    expect(draftNames(undefined)).toEqual([]);

    // Not every named field holds a value yet: nothing is asked.
    expect(previewBody(names, "partner", { title: "Fleet" })).toBeUndefined();
    expect(previewBody(names, "partner", { title: "Fleet", amount: "25000.5", partner: "p1", other: 1 })).toEqual({
      draft: { title: "Fleet", amount: "25000.5" },
      about: "p1",
    });
    // `about` goes along only as non-empty text.
    expect(previewBody(names, "partner", { title: "", amount: "1", partner: "" })).toEqual({
      draft: { title: "", amount: "1" },
    });
    expect(previewBody([], undefined, {})).toEqual({ draft: {} });

    expect(draftLines(["amount", "tags", "missing"], { amount: "25000.50", tags: ["a", "b"] })).toEqual([
      { field: "amount", value: "25000.50" },
      { field: "tags", value: "a, b" },
      { field: "missing", value: "" },
    ]);
  });

  test("text tones map onto drawn tones, unknown tones to plain", () => {
    expect(textTone("muted")).toBe("muted");
    expect(textTone("hint")).toBe("muted");
    expect(textTone("strong")).toBe("strong");
    expect(textTone("success")).toBe("accent");
    expect(textTone("danger")).toBe("danger");
    expect(textTone("warning")).toBe("danger");
    expect(textTone("sparkly")).toBe("plain");
    expect(textTone(undefined)).toBe("plain");
  });

  test("params fill placeholders as typed text and leave unknown ones", () => {
    expect(fillParams("{n} deals worth {total}", { n: 3, total: "25000.50" })).toBe("3 deals worth 25000.50");
    expect(fillParams("Hello {who}", {})).toBe("Hello {who}");
    expect(fillParams("Hello {who}", undefined)).toBe("Hello {who}");
    expect(fillParams("{a}{a}", { a: null })).toBe("");
    const words = (code: string) => (code === "crm.saved" ? "Saved {title}" : code);
    expect(messageText("crm.saved", { title: "Forklift" }, words)).toBe("Saved Forklift");
    expect(messageText("crm.other", "junk", words)).toBe("crm.other");
  });

  test("back/after: an action name as it came, a bare screen prefixed, back sends nothing", () => {
    expect(screenAction("crm.deals")).toBe("screen:crm.deals");
    expect(screenAction("screen:crm.deal")).toBe("screen:crm.deal");
    expect(screenAction("crm.deal:close")).toBe("crm.deal:close");
    expect(screenAction("back")).toBe(undefined);
    expect(screenAction("")).toBe(undefined);
    expect(screenAction(undefined)).toBe(undefined);
  });

  test("binding paths: xlarge's path and A2UI's @path, one key only", () => {
    expect(bindingPath({ path: "/deal/id" })).toBe("/deal/id");
    expect(bindingPath({ "@path": "/deal/id" })).toBe("/deal/id");
    expect(bindingPath({ path: "/a", other: 1 })).toBe(undefined);
    expect(bindingPath({ path: 3 })).toBe(undefined);
    expect(bindingPath("/deal/id")).toBe(undefined);
    expect(bindingPath(undefined)).toBe(undefined);
  });

  test("action context reads bindings, keeps literals, and adds version", () => {
    const data: Record<string, unknown> = { "/deal/id": "d7", "/deal/version": 4 };
    const read = (path: string): unknown => data[path];
    expect(
      actionContext(
        { id: { path: "/deal/id" }, amount: "25000.50", "@@note": "x", nested: { a: 1, b: 2 } },
        read,
        { "@path": "/deal/version" },
      ),
    ).toEqual({ id: "d7", amount: "25000.50", "@note": "x", nested: { a: 1, b: 2 }, version: 4 });
    expect(actionContext(undefined, read, 9)).toEqual({ version: 9 });
    expect(actionContext({ id: "d1" }, read, { path: "/missing" })).toEqual({ id: "d1" });
    expect(actionContext(["a"], read)).toEqual({});
  });

  test("Reed–Solomon matches the published HELLO WORLD 1-M codewords", () => {
    const data = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17];
    expect(reedSolomonRemainder(data, 10)).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  });

  test("a QR code picks the smallest version and draws its fixed patterns", () => {
    const qr = encodeQr("https://xlarge.test/pay/42")!;
    expect(qr.version).toBe(2);
    expect(qr.size).toBe(25);
    expect(qr.rows).toHaveLength(25);
    expect(finderAt(qr, 0, 0)).toBe(true);
    expect(finderAt(qr, qr.size - 7, 0)).toBe(true);
    expect(finderAt(qr, 0, qr.size - 7)).toBe(true);
    for (let i = 8; i < qr.size - 8; i++) {
      expect(qr.rows[6]![i]).toBe(i % 2 === 0);
      expect(qr.rows[i]![6]).toBe(i % 2 === 0);
    }
    // The dark module, and the alignment pattern centred at (18, 18).
    expect(qr.rows[qr.size - 8]![8]).toBe(true);
    expect(qr.rows[18]![18]).toBe(true);
    expect(qr.rows[17]![18]).toBe(false);
    expect(qr.rows[16]![18]).toBe(true);
    // Both format copies agree and name error correction level M.
    const format = formatBitsTopLeft(qr);
    expect(formatBitsSplit(qr)).toBe(format);
    expect(((format ^ 0x5412) >>> 13) & 0b11).toBe(0);
  });

  test("a version 1 code reads back as its bytes and error correction", () => {
    const qr = encodeQr("Hi xlarge")!;
    expect(qr.version).toBe(1);
    const codewords = readVersion1(qr);
    expect(codewords).toHaveLength(26);
    const data = codewords.slice(0, 16);
    expect(reedSolomonRemainder(data, 10)).toEqual(codewords.slice(16));
    // Byte mode (0100), length 9, then the UTF-8 bytes.
    const bits = data.map((b) => b.toString(2).padStart(8, "0")).join("");
    expect(bits.slice(0, 4)).toBe("0100");
    expect(parseInt(bits.slice(4, 12), 2)).toBe(9);
    const text = Array.from({ length: 9 }, (_, i) =>
      String.fromCharCode(parseInt(bits.slice(12 + i * 8, 20 + i * 8), 2)),
    ).join("");
    expect(text).toBe("Hi xlarge");
  });

  test("version 7 and up carry version information; too much text does not fit", () => {
    const qr = encodeQr("x".repeat(110))!;
    expect(qr.version).toBe(7);
    expect(qr.size).toBe(45);
    let bits = 0;
    for (let i = 0; i < 18; i++) {
      const a = qr.size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      expect(qr.rows[a]![b]).toBe(qr.rows[b]![a]);
      bits |= (qr.rows[b]![a]! ? 1 : 0) << i;
    }
    expect(bits).toBe(0x07c94);
    expect(encodeQr("é".repeat(1165))!.version).toBe(40);
    expect(encodeQr("x".repeat(2332))).toBe(undefined);
  });
});

describe("xlarge Columns, Detail, Metric and ChequeLeaf helpers", () => {
  test("columnWeights reads numbers and their text; the rest share evenly", () => {
    expect(columnWeights([2, 1], 2)).toEqual([2, 1]);
    expect(columnWeights(["2fr", "40%", " 1.5 "], 3)).toEqual([2, 40, 1.5]);
    expect(columnWeights([0, -1, "wide", null], 4)).toEqual([1, 1, 1, 1]);
    expect(columnWeights([3], 3)).toEqual([3, 1, 1]);
    expect(columnWeights(undefined, 2)).toEqual([1, 1]);
    expect(columnWeights([1, 2, 3], 1)).toEqual([1]);
  });

  test("detailEntries labels, formats and skips empty values", () => {
    const record = { id: "d1", title: "Fleet", amount: "25000.5", stage: "won", note: "", nested: { a: 1 } };
    const rows = [
      { field: "title", label: "crm.field.title" },
      { field: "amount", label: "crm.field.amount", format: "money" },
      { field: "stage", label: "crm.field.stage", enumPrefix: "crm.stage." },
      "note",
      { label: "no field" },
    ];
    expect(detailEntries(rows, record, false, upper)).toEqual([
      { field: "title", label: "CRM.FIELD.TITLE", text: "Fleet" },
      { field: "amount", label: "CRM.FIELD.AMOUNT", text: "25,000.50" },
      { field: "stage", label: "CRM.FIELD.STAGE", text: "CRM.STAGE.WON" },
      { field: "note", label: "NOTE", text: "" },
    ]);
    expect(detailEntries(rows, record, true, upper).map((e) => e.field)).toEqual(["title", "amount", "stage"]);
    // Without rows: every plain value under its key, nested objects left out.
    expect(detailEntries(undefined, record, true, (c) => c).map((e) => e.field)).toEqual([
      "id",
      "title",
      "amount",
      "stage",
    ]);
    expect(detailEntries(rows, null, true, upper)).toEqual([]);
  });

  test("detailEntries appends the row's unit and picks its tone", () => {
    const record = { value: "7.2", unit: "kg", verdict: "out_of_spec" };
    const rows = [
      { field: "value", label: "v", format: "decimal", unitField: "unit" },
      { field: "verdict", label: "s", enumPrefix: "verdict.", tones: { out_of_spec: "danger" } },
    ];
    expect(detailEntries(rows, record, false, upper)).toEqual([
      { field: "value", label: "V", text: "7.20 kg" },
      { field: "verdict", label: "S", text: "VERDICT.OUT_OF_SPEC", tone: "danger" },
    ]);
  });

  test("detailEntries: with update, an edit row is correctable and survives skipEmpty", () => {
    const record = { id: "d1", note: "", dept: "Sales", dept_code: "S1" };
    const rows = [
      { field: "note", label: "n", edit: { input: "note" } },
      { field: "dept", label: "d", edit: { input: "record", field: "dept_code" } },
      { field: "title", label: "t" },
    ];
    expect(detailEntries(rows, record, true, upper, true)).toEqual([
      { field: "note", label: "N", text: "", edit: { field: "note", input: "note" } },
      { field: "dept", label: "D", text: "Sales", edit: { field: "dept_code", input: "record" } },
    ]);
    // Without update nothing is correctable, and the empty note is skipped.
    expect(detailEntries(rows, record, true, upper, false)).toEqual([
      { field: "dept", label: "D", text: "Sales" },
    ]);
  });

  test("detailEditContext sends id, version and the one value; empty is null", () => {
    expect(detailEditContext({ id: "d1", version: 4, note: "a" }, "note", "b")).toEqual({
      id: "d1",
      version: 4,
      note: "b",
    });
    expect(detailEditContext({ id: "d1" }, "note", "")).toEqual({ id: "d1", note: null });
    expect(detailEditContext(undefined, "note", "x")).toEqual({ note: "x" });
    expect(sameValue("12", 12)).toBe(true);
    expect(sameValue("", null)).toBe(true);
    expect(sameValue("a", "b")).toBe(false);
  });

  test("metricText formats from the text, never through a float", () => {
    expect(metricText("1250000.5", "money")).toBe("1,250,000.50");
    expect(metricText("0.1", "decimal")).toBe("0.10");
    expect(metricText("12345678901234567890.123", "amount")).toBe("12,345,678,901,234,567,890.123");
    expect(metricText("12.5", "percent")).toBe("12.5%");
    expect(metricText("12.5%", "percent")).toBe("12.5%");
    expect(metricText("1204", "count")).toBe("1,204");
    expect(metricText("-98765.4321", "number")).toBe("-98,765.4321");
    expect(metricText(42, "integer")).toBe("42");
    expect(metricText("n/a", "count")).toBe("n/a");
    expect(metricText("1204", undefined)).toBe("1204");
    expect(metricText(null, "money")).toBe("");
  });

  test("changeDirection, changePercent and changeTone follow `better`", () => {
    expect(changeDirection("12.5")).toBe("up");
    expect(changeDirection("+4")).toBe("up");
    expect(changeDirection("-3")).toBe("down");
    expect(changeDirection("-0.00")).toBe("flat");
    expect(changeDirection("4%")).toBe("up");
    expect(changeDirection("soon")).toBe(undefined);

    // A whole-number percent, rounded half away from zero on the text.
    expect(changePercent("12.5")).toBe("13%");
    expect(changePercent("12.49")).toBe("12%");
    expect(changePercent("-12.5")).toBe("13%");
    expect(changePercent("-2.4")).toBe("2%");
    expect(changePercent("+4")).toBe("4%");
    expect(changePercent("99.5%")).toBe("100%");
    expect(changePercent("0.4")).toBe("0%");
    expect(changePercent("0")).toBe("0%");
    expect(changePercent("001234.7")).toBe("1,235%");
    expect(changePercent("99999999999999999999.5")).toBe("100,000,000,000,000,000,000%");
    expect(changePercent(7)).toBe("7%");
    expect(changePercent("soon")).toBe(undefined);
    expect(changePercent(null)).toBe(undefined);
    expect(changePercent("")).toBe(undefined);

    expect(changeTone("up", "up")).toBe("good");
    expect(changeTone("down", "up")).toBe("bad");
    expect(changeTone("up", "lower")).toBe("bad");
    expect(changeTone("down", "less")).toBe("good");
    expect(changeTone("flat", "up")).toBe("neutral");
    expect(changeTone("up", undefined)).toBe("neutral");
    expect(changeTone(undefined, "up")).toBe("neutral");
  });

  test("chequeLeafRows reads one leaf per row, the state word only when void", () => {
    const rows = [
      {
        id: "leaf-1",
        number: "CHK-2026-0001",
        state: "printed",
        date: "2026-11-20",
        payee: "Acme Logistics",
        amount: "15000",
        amountWords: "Fifteen thousand",
        memo: "Invoice 42",
        layout: { date: { top: 12, left: 160 }, amount: { top: 30, left: 160 } },
        stub: { number: "CHK-2026-0001", date: "2026-11-20", payee: "Acme Logistics", amount: "15000.5", memo: "Invoice 42" },
      },
      { number: "CHK-2026-0002", state: "void", stub: null },
      "not a row",
      { state: "blank" },
    ];
    expect(chequeLeafRows(rows, "bank.cheque_leaf_state.", upper)).toEqual([
      {
        key: "id:leaf-1",
        number: "CHK-2026-0001",
        state: "printed",
        voidWord: "",
        date: "2026-11-20",
        payee: "Acme Logistics",
        amount: "15,000.00",
        amountWords: "Fifteen thousand",
        memo: "Invoice 42",
        stub: { number: "CHK-2026-0001", date: "2026-11-20", payee: "Acme Logistics", amount: "15,000.50", memo: "Invoice 42" },
      },
      {
        key: "no:CHK-2026-0002",
        number: "CHK-2026-0002",
        state: "void",
        voidWord: "BANK.CHEQUE_LEAF_STATE.VOID",
        date: "",
        payee: "",
        amount: "",
        amountWords: "",
        memo: "",
        stub: undefined,
      },
      {
        key: "at:2",
        number: "",
        state: "blank",
        voidWord: "",
        date: "",
        payee: "",
        amount: "",
        amountWords: "",
        memo: "",
        stub: undefined,
      },
    ]);
    // An amount that is not a plain decimal is shown as it came.
    expect(chequeLeafRows([{ amount: "1.250,00" }], undefined, upper)[0]!.amount).toBe("1.250,00");
    expect(chequeLeafRows([{ state: "void" }], undefined, upper)[0]!.voidWord).toBe("VOID");
    expect(chequeLeafRows(undefined, "x.", upper)).toEqual([]);
  });

  test("cardHeading translates a non-empty heading with its prefix", () => {
    expect(cardHeading("new", "crm.stage.", "Deals", upper)).toBe("CRM.STAGE.NEW");
  });

  test("cardHeading shows the value as it came without a prefix", () => {
    expect(cardHeading("Acme", undefined, "Deals", upper)).toBe("Acme");
  });

  test("cardHeading falls back to the translated title for an empty heading", () => {
    expect(cardHeading(undefined, "crm.stage.", "Deals", upper)).toBe("Deals");
    expect(cardHeading("", "crm.stage.", "Deals", upper)).toBe("Deals");
  });

  test("cardStateText draws no badge for an empty, null or missing state", () => {
    expect(cardStateText("", "crm.state.", upper)).toBeUndefined();
    expect(cardStateText(null, "crm.state.", upper)).toBeUndefined();
    expect(cardStateText(undefined, "crm.state.", upper)).toBeUndefined();
  });

  test("cardStateText translates the state with enumPrefix", () => {
    expect(cardStateText("active", "crm.state.", upper)).toBe("CRM.STATE.ACTIVE");
  });

  test("cardStateTone reads the state's tone and defaults an unknown tone to neutral", () => {
    expect(cardStateTone({ active: "success" }, "active")).toBe("success");
    expect(cardStateTone({ active: "loud" }, "active")).toBe("neutral");
    expect(cardStateTone(undefined, "active")).toBe("neutral");
  });

  test("chartKind reads xlarge's sparkline, line and bars; anything else is a donut", () => {
    expect(chartKind("sparkline")).toBe("sparkline");
    expect(chartKind("line")).toBe("line");
    expect(chartKind("bars")).toBe("bars");
    expect(chartKind("donut")).toBe("donut");
    // xlarge's client draws a donut for every other word, `bar` and `pie` too.
    expect(chartKind("bar")).toBe("donut");
    expect(chartKind("pie")).toBe("donut");
    expect(chartKind(undefined)).toBe("donut");
  });

  test("chartPoints reads lab_samples.figures' byState with its prefix and tones", () => {
    // figures.toml: label_prefix = "lab_samples.sample_state.", tones by state.
    const byState = [
      { label: "received", value: 7 },
      { label: "completed", value: 12 },
      { label: "disposed", value: 0 },
      { label: "rejected", value: 1 },
    ];
    const tones = { received: "info", completed: "success", disposed: "neutral", rejected: "danger" };
    expect(chartPoints(byState, { labelPrefix: "lab_samples.sample_state.", tones }, upper)).toEqual([
      { key: "at:0:received", label: "LAB_SAMPLES.SAMPLE_STATE.RECEIVED", raw: "7", value: "7", size: 7, tone: "info" },
      { key: "at:1:completed", label: "LAB_SAMPLES.SAMPLE_STATE.COMPLETED", raw: "12", value: "12", size: 12, tone: "success" },
      { key: "at:2:disposed", label: "LAB_SAMPLES.SAMPLE_STATE.DISPOSED", raw: "0", value: "0", size: 0, tone: "neutral" },
      { key: "at:3:rejected", label: "LAB_SAMPLES.SAMPLE_STATE.REJECTED", raw: "1", value: "1", size: 1, tone: "danger" },
    ]);
  });

  test("chartPoints reads receivedByDay by its date format, numbers grouped", () => {
    // figures.toml: label_format = "date"; no format, so `number`.
    expect(
      chartPoints([{ label: "2026-11-23", value: 1250 }, { label: "2026-11-24", value: "3" }], { labelFormat: "date" }, upper),
    ).toEqual([
      { key: "at:0:2026-11-23", label: "2026-11-23", raw: "1250", value: "1,250", size: 1250 },
      { key: "at:1:2026-11-24", label: "2026-11-24", raw: "3", value: "3", size: 3 },
    ]);
  });

  test("chartPoints shows a money caption as it came and drops points with no number", () => {
    // The dashboard's money points: the caption is major units as text.
    const points = chartPoints(
      [
        { label: "2026-10", value: 12345678901234567, caption: "123456789012345.67" },
        { label: "2026-11", value: "n/a" },
        { label: "unknown tone", value: "5" },
        "not a row",
      ],
      { format: "money", tones: { "unknown tone": "good" } },
      upper,
    );
    expect(points.map((point) => [point.label, point.raw, point.value, point.tone])).toEqual([
      ["2026-10", "123456789012345.67", "123,456,789,012,345.67", undefined],
      ["unknown tone", "5", "5.00", undefined],
    ]);
    expect(chartPoints(undefined, {}, upper)).toEqual([]);
    // An object of label → value is not a shape xlarge sends.
    expect(chartPoints({ won: "3" }, {}, upper)).toEqual([]);
  });

  test("chartHeadline is the exact total with sum, else the last value", () => {
    const points = chartPoints(
      [{ label: "a", value: "0.1" }, { label: "b", value: "0.2" }, { label: "c", value: "1250" }],
      {},
      upper,
    );
    expect(chartHeadline(points, true, undefined)).toBe("1,250.3");
    expect(chartHeadline(points, undefined, undefined)).toBe("1,250");
    expect(chartHeadline(points, true, "money")).toBe("1,250.30");
    expect(chartHeadline([], true, undefined)).toBe("");
  });

  test("sumDecimals adds exactly, never through a float", () => {
    expect(sumDecimals(["0.1", "0.2"])).toBe("0.3");
    expect(sumDecimals(["125000.10", "40000.20", "9000"])).toBe("174000.30");
    expect(sumDecimals(["-5.5", "2"])).toBe("-3.5");
    expect(sumDecimals(["99999999999999999.99", "0.01"])).toBe("100000000000000000.00");
    expect(sumDecimals(["n/a", "+4"])).toBe("4");
    expect(sumDecimals([])).toBe("0");
  });

  test("pieShares gives positive points their share", () => {
    expect(pieShares([{ size: 3 }, { size: 1 }, { size: -2 }])).toEqual([0.75, 0.25, 0]);
    expect(pieShares([{ size: 0 }])).toEqual([0]);
  });

  // What calendar.month answers (xlarge src/platform/src/calendar.rs `Month`).
  const NOVEMBER = {
    month: "2026-11",
    first: "2026-11-01",
    last: "2026-11-30",
    previous: "2026-10",
    next: "2026-12",
    items: [
      { id: "wo1", day: "2026-11-24", start: "2026-11-24T06:30:00Z", end: null, time: "09:30", title: "Boiler service", screen: "screen:work_orders.order", tone: "info", module: "work_orders", label: "work_orders.calendar.job" },
      { id: "ev1", day: "2026-11-24", start: null, end: null, time: null, title: "Audit", screen: "screen:events.event", tone: null, module: "events", label: "events.calendar.event" },
      { id: "dl1", day: "2026-11-30", time: null, title: "VAT return", screen: "screen:deadlines.deadline", tone: "danger", module: "deadlines", label: "deadlines.calendar.deadline" },
    ],
    sources: [
      { module: "work_orders", label: "work_orders.calendar.job", count: 1 },
      { module: "events", label: "events.calendar.event", count: 1 },
    ],
    missing: [{ module: "calibration", label: "calibration.calendar.due", code: "calendar.timed_out" }],
    incomplete: true,
  };

  test("calendarMonth lays out calendar.month's answer Monday first with its items", () => {
    const month = calendarMonth(NOVEMBER);
    expect(month?.month).toBe("2026-11");
    expect([month?.year, month?.monthNumber, month?.previous, month?.next]).toEqual([2026, 11, "2026-10", "2026-12"]);
    // 1 November 2026 is a Sunday: six blanks lead, five weeks after.
    expect(month?.weeks.length).toBe(6);
    expect(month?.weeks[0]!.map((day) => day.day)).toEqual([0, 0, 0, 0, 0, 0, 1]);
    expect(month?.weeks[5]!.map((day) => day.day)).toEqual([30, 0, 0, 0, 0, 0, 0]);
    const day = month?.weeks.flat().find((cell) => cell.date === "2026-11-24");
    expect(day?.items).toEqual([
      { key: "0:wo1", id: "wo1", day: "2026-11-24", time: "09:30", title: "Boiler service", screen: "screen:work_orders.order", tone: "info", module: "work_orders", label: "work_orders.calendar.job" },
      { key: "1:ev1", id: "ev1", day: "2026-11-24", time: "", title: "Audit", screen: "screen:events.event", tone: "neutral", module: "events", label: "events.calendar.event" },
    ]);
    expect(month?.sources).toEqual([
      { module: "work_orders", label: "work_orders.calendar.job", count: "1" },
      { module: "events", label: "events.calendar.event", count: "1" },
    ]);
    expect(month?.missing).toEqual([{ module: "calibration", label: "calibration.calendar.due" }]);
    expect(month?.shown).toBe(3);
  });

  test("calendarMonth filters by module and needs a whole month", () => {
    const events = calendarMonth(NOVEMBER, "events");
    expect(events?.shown).toBe(1);
    expect(events?.weeks.flat().flatMap((cell) => cell.items.map((item) => item.id))).toEqual(["ev1"]);
    // February 2027 starts on a Monday: four full weeks, no blanks.
    const february = calendarMonth({ month: "2027-02", first: "2027-02-01", last: "2027-02-28", items: [] });
    expect(february?.weeks.length).toBe(4);
    expect(february?.weeks[0]![0]!.date).toBe("2027-02-01");
    expect([february?.previous, february?.next, february?.shown]).toEqual(["", "", 0]);
    expect(calendarMonth("2026-11")).toBe(undefined);
    expect(calendarMonth({ month: "2026-11" })).toBe(undefined);
    expect(calendarMonth(undefined)).toBe(undefined);
  });

  test("calendarPeriod asks a month again as xlarge's client does", () => {
    expect(calendarPeriod("2026-10")).toEqual({ period: "between", from: "2026-10-01", to: "2026-10-31" });
    expect(calendarPeriod("2028-02")).toEqual({ period: "between", from: "2028-02-01", to: "2028-02-29" });
    expect(lastOfMonth("2026-02")).toBe("2026-02-28");
    expect(calendarPeriod("")).toBe(undefined);
    expect(calendarPeriod(undefined)).toBe(undefined);
  });

  test("conversationMessages reads talk.on's rows newest first, drawn oldest first", () => {
    const rows = [
      { id: "m3", by: { id: "u1", name: "Deniz" }, text: null, takenBack: true, at: "2026-11-20T10:02:00Z", mine: true, reactions: [], myReaction: [] },
      { id: "m2", by: null, text: "Ready at noon.", takenBack: false, at: "2026-11-20T09:40:00Z", mine: false, reactions: [{ emoji: "👍", count: 2 }, { emoji: "🎉", count: 1 }], myReaction: ["👍"] },
      { id: "m1", by: { id: "u2", name: "Ece" }, text: "Is S-0012 in?", takenBack: false, at: "2026-11-20T09:15:00Z", mine: false },
    ];
    const messages = conversationMessages(rows);
    expect(messages.map((message) => [message.id, message.by, message.text, message.at, message.mine, message.takenBack])).toEqual([
      ["m1", "Ece", "Is S-0012 in?", "2026-11-20 09:15", false, false],
      ["m2", "", "Ready at noon.", "2026-11-20 09:40", false, false],
      ["m3", "Deniz", "", "2026-11-20 10:02", true, true],
    ]);
    expect(messages[1]!.reactions).toEqual([
      { emoji: "👍", count: 2, mine: true },
      { emoji: "✅", count: 0, mine: false },
      { emoji: "👀", count: 0, mine: false },
      { emoji: "🎉", count: 1, mine: false },
    ]);
    expect(messages[0]!.reactions.map((reaction) => reaction.count)).toEqual([0, 0, 0]);
    expect(conversationMessages(undefined)).toEqual([]);
  });

  test("conversationAround reads talk.about and the record's id from the talk id", () => {
    expect(
      conversationAround({
        talk: "r_sample_01JABCDEF",
        people: [{ id: "u2", name: "Ece" }, { id: "", name: "nobody" }],
        unread: true,
        follow: { record: "talk:r_sample_01JABCDEF", read: "talk.one" },
      }),
    ).toEqual({ talk: "r_sample_01JABCDEF", record: "01JABCDEF", people: [{ id: "u2", name: "Ece" }], unread: true });
    // A kind with an underscore: the id is after the last one.
    expect(conversationAround({ talk: "r_work_order_01K" }).record).toBe("01K");
    expect(conversationAround({ talk: "p_a_b" }).record).toBe("");
    expect(conversationAround(undefined)).toEqual({ talk: "", record: "", people: [], unread: false });
  });
});

describe("wizardStep", () => {
  test("next moves on from a complete page and stays on an incomplete one", () => {
    expect(wizardStep("next", 0, 3, true)).toEqual({ page: 1, submit: false });
    expect(wizardStep("next", 1, 3, false)).toEqual({ page: 1, submit: false });
  });

  test("next on the last page submits; back stops at the first page", () => {
    expect(wizardStep("next", 2, 3, true)).toEqual({ page: 2, submit: true });
    expect(wizardStep("next", 0, 1, true)).toEqual({ page: 0, submit: true });
    expect(wizardStep("back", 2, 3, false)).toEqual({ page: 1, submit: false });
    expect(wizardStep("back", 0, 3, true)).toEqual({ page: 0, submit: false });
  });

  test("a page out of range is clamped first", () => {
    expect(wizardStep("next", 9, 3, true)).toEqual({ page: 2, submit: true });
    expect(wizardStep("back", -4, 3, true)).toEqual({ page: 0, submit: false });
    expect(wizardStep("next", 0, 0, true)).toEqual({ page: 0, submit: true });
  });
});

describe("Steps helpers", () => {
  test("stepsAnswer reads the steps, last words and stop code from the answer", () => {
    const answer = {
      words: "Made the deal.",
      stopped: "agents.stopped.budget",
      steps: [
        { action: "crm.create_deal", input: { title: "Fleet" }, outcome: "done", opens: { screen: "screen:crm.deal", about: "d1" } },
        { action: "crm.delete_deal", input: { id: "d0" }, outcome: "refused", code: "auth.forbidden" },
        { action: "crm.win_deal", input: { id: "d1" }, outcome: "waiting" },
        { action: "crm.deals", outcome: "looked" },
        { input: {} },
        "crm.deals",
      ],
    };
    expect(stepsAnswer(answer, undefined)).toEqual({
      words: "Made the deal.",
      stopped: "agents.stopped.budget",
      steps: [
        {
          action: "crm.create_deal",
          input: { title: "Fleet" },
          outcome: "done",
          opens: { screen: "screen:crm.deal", about: "d1" },
        },
        { action: "crm.delete_deal", input: { id: "d0" }, outcome: "refused", code: "auth.forbidden" },
        { action: "crm.win_deal", input: { id: "d1" }, outcome: "waiting" },
        { action: "crm.deals", input: {}, outcome: undefined },
      ],
    });
    // `answer` names the key; an empty list still draws (as "no steps").
    expect(stepsAnswer({ flow: [] }, "flow")).toEqual({ steps: [] });
  });

  test("stepsAnswer is undefined without an answer or without a list under the key", () => {
    expect(stepsAnswer(null, "steps")).toBeUndefined();
    expect(stepsAnswer(undefined, undefined)).toBeUndefined();
    expect(stepsAnswer({ steps: "x" }, undefined)).toBeUndefined();
    expect(stepsAnswer({ steps: [] }, "flow")).toBeUndefined();
    expect(stepsAnswer([{ action: "a" }], undefined)).toBeUndefined();
  });

  test("stepName: the audit words of a write, else a look into the module's list", () => {
    const words: Record<string, string> = {
      "audit.action.crm.create_deal": "Created a deal",
      "crm.nav.crm": "Deals",
      "agents.step.looked_in": "Looked in {place}",
      "agents.step.looked": "Looked",
    };
    const translate = (code: string): string => words[code] ?? code;
    expect(stepName("crm.create_deal", translate)).toBe("Created a deal");
    expect(stepName("crm.deals", translate)).toBe("Looked in Deals");
    expect(stepName("bank.accounts", translate)).toBe("Looked");
    expect(stepName("bank.accounts", (code) => code)).toBe("agents.step.looked");
  });

  test("opensContext: an object as it is, an id as { id }, nothing as {}", () => {
    expect(opensContext({ id: "d1", tab: "notes" })).toEqual({ id: "d1", tab: "notes" });
    expect(opensContext("d1")).toEqual({ id: "d1" });
    expect(opensContext(7)).toEqual({ id: 7 });
    expect(opensContext(undefined)).toEqual({});
    expect(opensContext(null)).toEqual({});
  });
});

describe("Arrange helpers", () => {
  test("moveItem moves one entry and ignores moves out of range", () => {
    expect(moveItem(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(moveItem(["a", "b", "c"], 2, 1)).toEqual(["a", "c", "b"]);
    expect(moveItem(["a", "b"], 0, -1)).toEqual(["a", "b"]);
    expect(moveItem(["a", "b"], 1, 2)).toEqual(["a", "b"]);
    expect(moveItem(["a", "b"], 0.5, 1)).toEqual(["a", "b"]);
    const items = ["a", "b"];
    expect(moveItem(items, 0, 1)).not.toBe(items);
    expect(items).toEqual(["a", "b"]);
  });

  const WORDS: Record<string, string> = {
    "lab.block.header": "Header",
    "lab.block.note": "Note",
    "lab.field.value": "Value",
    "lab.field.unit": "Unit",
    "lab.field.range": "Range",
  };
  const say = (code: string): string => WORDS[code] ?? code;

  test("arrangeText shows the translated label, else the key or kind", () => {
    expect(arrangeText({ kind: "header", label: "lab.block.header" }, say)).toBe("Header");
    expect(arrangeText({ kind: "x", label: "lab.missing" }, say)).toBe("lab.missing");
    expect(arrangeText({ key: "note-2", kind: "note" }, say)).toBe("note-2");
    expect(arrangeText({ kind: "note" }, say)).toBe("note");
    expect(arrangeText({}, say)).toBe("");
    expect(arrangeText("Won", say)).toBe("Won");
    expect(arrangeText(null, say)).toBe("");
  });

  test("arrangeRows keys each item: key, else kind, else kind-<n> when removable", () => {
    const rows = arrangeRows(
      [
        { kind: "header", label: "lab.block.header", shown: true, kept: true },
        { key: "note-1", kind: "note", label: "lab.block.note", shown: false, removable: true, text: "a" },
        { kind: "note", label: "lab.block.note", shown: true, removable: true, text: "" },
        { kind: "note", label: "lab.block.note", removable: true, fields: ["x"] },
        { kind: "results", label: "lab.block.results" },
      ],
      say,
    );
    expect(rows.map((row) => row.key)).toEqual(["header", "note-1", "note-2", "note-3", "results"]);
    expect(rows.map((row) => row.text)).toEqual(["Header", "Note", "Note", "Note", "lab.block.results"]);
    expect(rows.map((row) => row.shown)).toEqual([true, false, true, true, true]);
    expect(rows.map((row) => row.kept)).toEqual([true, false, false, false, false]);
    expect(rows.map((row) => row.removable)).toEqual([false, true, true, true, false]);
    expect(rows.map((row) => row.note)).toEqual([undefined, "a", "", undefined, undefined]);
    expect(rows.map((row) => row.index)).toEqual([0, 1, 2, 3, 4]);
  });

  test("patchArrangeItem changes one object item and leaves the list as it came", () => {
    const items = [{ kind: "a", shown: true }, { kind: "b", shown: true }];
    expect(patchArrangeItem(items, 1, { shown: false })).toEqual([
      { kind: "a", shown: true },
      { kind: "b", shown: false },
    ]);
    expect(items[1]).toEqual({ kind: "b", shown: true });
    expect(patchArrangeItem(["plain"], 0, { shown: false })).toEqual(["plain"]);
  });

  test("newArrangeItem is a removable, shown item of kind add with a label code", () => {
    expect(newArrangeItem("note", "lab.block.note")).toEqual({
      kind: "note",
      label: "lab.block.note",
      shown: true,
      removable: true,
      text: "",
    });
    expect(newArrangeItem("note", undefined)).toEqual({
      kind: "note",
      label: "note",
      shown: true,
      removable: true,
      text: "",
    });
    expect(newArrangeItem(undefined, "lab.block.note")).toBe(undefined);
    expect(newArrangeItem("", "lab.block.note")).toBe(undefined);
  });

  test("arrangeField is the key the list goes under: field, else items", () => {
    expect(arrangeField("blocks")).toBe("blocks");
    expect(arrangeField("")).toBe("items");
    expect(arrangeField(undefined)).toBe("items");
    expect(arrangeField(3)).toBe("items");
  });

  test("arrangeContext sends the items under field, with version when set", () => {
    expect(arrangeContext("blocks", [{ kind: "b" }, { kind: "a" }], 7)).toEqual({
      blocks: [{ kind: "b" }, { kind: "a" }],
      version: 7,
    });
    expect(arrangeContext("blocks", [], undefined)).toEqual({ blocks: [] });
    expect(arrangeContext(undefined, ["a"], null)).toEqual({ items: ["a"] });
    expect(arrangeContext("", ["a"], "v")).toEqual({ items: ["a"], version: "v" });
  });

  test("arrangeMoved fills name, place and count", () => {
    expect(arrangeMoved("{name} moved to {at} of {count}", "Note", 2, 5)).toBe("Note moved to 2 of 5");
    expect(arrangeMoved("{at}/{count}: {name} {name}", "X", 1, 1)).toBe("1/1: X X");
  });

  test("arrangeFieldRows translates each label, keys it and marks shown and kept", () => {
    const fields = arrangeFieldRows(
      {
        fields: [
          { key: "value", label: "lab.field.value", shown: true },
          { key: "unit", label: "lab.field.unit", shown: false, kept: true },
          { label: "lab.field.range" },
        ],
      },
      say,
    );
    expect(fields.map((field) => field.key)).toEqual(["value", "unit", "2"]);
    expect(fields.map((field) => field.text)).toEqual(["Value", "Unit", "Range"]);
    expect(fields.map((field) => field.shown)).toEqual([true, false, true]);
    expect(fields.map((field) => field.kept)).toEqual([false, true, false]);
    expect(arrangeFieldRows({}, say)).toEqual([]);
    expect(arrangeFieldRows("plain", say)).toEqual([]);
    expect(arrangeFieldRows({ fields: "x" }, say)).toEqual([]);
  });

  test("arrangeFieldsSummary counts shown, or says inside when every field is kept", () => {
    const mixed = arrangeFieldRows(
      {
        fields: [
          { key: "a", label: "lab.field.value", shown: true },
          { key: "b", label: "lab.field.unit", shown: false },
          { key: "c", label: "lab.field.range" },
        ],
      },
      say,
    );
    expect(arrangeFieldsSummary("Header", mixed)).toEqual({
      code: "arrange.fields",
      params: { name: "Header", shown: 2, count: 3 },
    });
    const kept = arrangeFieldRows(
      {
        fields: [
          { key: "a", shown: true, kept: true },
          { key: "b", shown: false, kept: true },
        ],
      },
      say,
    );
    expect(arrangeFieldsSummary("Header", kept)).toEqual({
      code: "arrange.inside",
      params: { count: 2 },
    });
    expect(arrangeFieldsSummary("Header", [])).toBe(undefined);
  });

  test("moveArrangeField reorders one item fields and leaves the item as it came", () => {
    const item = { kind: "header", fields: [{ key: "a" }, { key: "b" }, { key: "c" }] };
    expect(moveArrangeField(item, 0, 2)).toEqual({
      kind: "header",
      fields: [{ key: "b" }, { key: "c" }, { key: "a" }],
    });
    expect(moveArrangeField(item, 0, 9)).toEqual(item);
    expect(moveArrangeField({ kind: "plain" }, 0, 1)).toEqual({ kind: "plain" });
    expect(item.fields.map((field) => field.key)).toEqual(["a", "b", "c"]);
  });

  test("setArrangeFieldShown flips one field shown and leaves the item as it came", () => {
    const item = {
      kind: "header",
      fields: [{ key: "a", shown: true }, { key: "b", shown: true, kept: true }, "raw"],
    };
    expect(setArrangeFieldShown(item, 0, false)).toEqual({
      kind: "header",
      fields: [{ key: "a", shown: false }, { key: "b", shown: true, kept: true }, "raw"],
    });
    expect(setArrangeFieldShown({ kind: "plain" }, 0, false)).toEqual({ kind: "plain" });
    expect(item.fields[0]).toEqual({ key: "a", shown: true });
  });
});

describe("Table board helpers", () => {
  const translate = (code: string) => code === "list.ungrouped" ? "Ungrouped" : code.toUpperCase();

  test("boardColumns reads stored values from groupOptions in order", () => {
    expect(boardColumns([{ state: "won" }], { group: "state", groupOptions: ["active", "won"] }, translate)).toEqual([
      { value: "active", label: "active", count: 0 },
      { value: "won", label: "won", count: 1 },
    ]);
  });

  test("boardColumns reads custom groupColumns keys and skips archived records", () => {
    expect(boardColumns([], {
      group: "stage",
      groupColumns: [
        { code: "new", caption: "New deals" },
        { code: "old", caption: "Old deals", archived: true },
      ],
      groupColumnValue: "code",
      groupColumnLabel: "caption",
      groupPrefix: "stage.",
    }, translate)).toEqual([{ value: "new", label: "New deals", count: 0 }]);
  });

  test("boardColumns appends further stored values in first-seen order", () => {
    expect(boardColumns(
      [{ state: "won" }, { state: "lost" }, { state: "won" }],
      { group: "state", groupOptions: ["active"] },
      translate,
    ).map((column) => column.value)).toEqual(["active", "won", "lost"]);
  });

  test("boardColumns labels the empty value as ungrouped", () => {
    expect(boardColumns([{ state: "" }], { group: "state", groupPrefix: "state." }, translate)).toEqual([
      { value: "", label: "Ungrouped", count: 1 },
    ]);
  });

  test("boardColumnLabel applies groupPrefix when present", () => {
    expect(boardColumnLabel("won", "crm.state.", translate)).toBe("CRM.STATE.WON");
  });

  test("boardColumnLabel shows the stored value without groupPrefix", () => {
    expect(boardColumnLabel("won", undefined, translate)).toBe("won");
  });

  test("boardCardTitle follows card, name, title and id fallback order", () => {
    expect(boardCardTitle({ heading: "Configured", name: "Named", title: "Titled", id: "r1" }, "heading")).toBe("Configured");
    expect(boardCardTitle({ name: "Named", title: "Titled", id: "r1" }, "heading")).toBe("Named");
    expect(boardCardTitle({ title: "Titled", id: "r1" }, "heading")).toBe("Titled");
    expect(boardCardTitle({ id: "r1" }, "heading")).toBe("r1");
  });

  test("boardMoveBody sends the destination under moveField", () => {
    expect(boardMoveBody({ id: "r1", version: 4, state: "active" }, "state", "deals.move", "stage", "won")).toEqual({
      id: "r1",
      version: 4,
      stage: "won",
    });
  });

  test("boardMoveBody falls back to group without moveField", () => {
    expect(boardMoveBody({ id: "r1", version: 4, state: "active" }, "state", "deals.move", undefined, "won")).toEqual({
      id: "r1",
      version: 4,
      state: "won",
    });
  });

  test("boardMoveBody allows no move without a row version", () => {
    expect(boardMoveBody({ id: "r1", state: "active" }, "state", "deals.move", undefined, "won")).toBeUndefined();
  });

  test("boardMoveBody allows no move to the same column", () => {
    expect(boardMoveBody({ id: "r1", version: 4, state: "active" }, "state", "deals.move", undefined, "active")).toBeUndefined();
  });

  test("boardMoveBody allows no move without a move action", () => {
    expect(boardMoveBody({ id: "r1", version: 4, state: "active" }, "state", undefined, undefined, "won")).toBeUndefined();
  });

  test("boardMoveBody allows no move to the empty column", () => {
    expect(boardMoveBody({ id: "r1", version: 4, state: "active" }, "state", "deals.move", undefined, "")).toBeUndefined();
  });
});

describe("xlarge Form once key", () => {
  test("one key is made per slot and reused until a send is accepted", () => {
    let made = 0;
    const make = (): string => "key-" + String(++made);
    expect(onceKey(undefined, undefined, make)).toBe(undefined);
    expect(onceKey(false, undefined, make)).toBe(undefined);
    expect(onceKey("true", undefined, make)).toBe(undefined);
    expect(onceKey(true, undefined, make)).toBe("key-1");
    expect(onceKey(true, "key-1", make)).toBe("key-1");
    // The renderer clears the key after an accepted send.
    expect(onceKey(true, undefined, make)).toBe("key-2");
    expect(made).toBe(2);
  });

  test("a once key sits beside version, and without one the context is untouched", () => {
    const context = { title: "Fleet", version: 9 };
    expect(onceContext(context, "key-1")).toEqual({
      title: "Fleet",
      version: 9,
      idempotencyKey: "key-1",
    });
    expect(onceContext(context, undefined)).toBe(context);
  });
});
