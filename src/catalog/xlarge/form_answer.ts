/**
 * The value a `Form` with `answer` shows once, from the host last answer.
 *
 * xlarge web client reads `answer()[key]` when it is a non-empty string and
 * shows it under `action.answer_once`. A value that starts with `/` is a path
 * on the xlarge server: with the host `serverOrigin` it becomes the whole
 * address, and without it it is shown as it came. Any other value, a full URL
 * included, is shown unchanged. A missing key, an empty value or an answer
 * that is not a record draws nothing.
 */
export function formAnswerText(
  answer: unknown,
  key: string | undefined,
  serverOrigin?: string,
): string | undefined {
  if (typeof key !== "string" || key.length === 0) {
    return undefined;
  }
  if (typeof answer !== "object" || answer === null || Array.isArray(answer)) {
    return undefined;
  }
  const value = (answer as Record<string, unknown>)[key];
  if (typeof value !== "string" || value.length === 0) {
    return undefined;
  }
  if (
    value.startsWith("/") &&
    typeof serverOrigin === "string" &&
    serverOrigin.length > 0
  ) {
    return `${serverOrigin.replace(/\/+$/, "")}${value}`;
  }
  return value;
}
