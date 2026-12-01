import { DataModel } from "../../core/data_model";
import type { Translate } from "./model";

/** The screen title xlarge's web client derives from its root component. */
export function xlargePageTitle(
  root: Readonly<Record<string, unknown>>,
  model: unknown,
  translate: Translate,
): string {
  const headingPath = root.heading;
  if (typeof headingPath === "string") {
    const value = new DataModel(model).get(headingPath);
    const heading = value === null || value === undefined ? "" : String(value);
    if (heading !== "") {
      return typeof root.headingPrefix === "string"
        ? translate(`${root.headingPrefix}${heading}`)
        : heading;
    }
  }

  const title = root.title ?? root.pageTitle;
  return typeof title === "string" ? translate(title) : "";
}
