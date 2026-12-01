import { describe, expect, test } from "nsh/test";
import fixture from "../../../tests/fixtures/xlarge/crm-deals.json";
import { xlargePageTitle } from "./page_title";

const translate = (code: string): string => `translated:${code}`;

describe("xlargePageTitle", () => {
  test("uses the non-empty value at the root heading path", () => {
    const root = { heading: "/record/number", title: "title", pageTitle: "page" };
    const model = { record: { number: "D-42" } };

    expect(xlargePageTitle(root, model, translate)).toBe("D-42");
  });

  test("translates a heading with headingPrefix", () => {
    const root = { heading: "/record/number", headingPrefix: "lang." };
    const model = { record: { number: "D-42" } };

    expect(xlargePageTitle(root, model, translate)).toBe("translated:lang.D-42");
  });

  test("falls back to title for an empty, null, or missing heading value", () => {
    const root = { heading: "/record/number", title: "title", pageTitle: "page" };

    expect(xlargePageTitle(root, { record: { number: "" } }, translate)).toBe("translated:title");
    expect(xlargePageTitle(root, { record: { number: null } }, translate)).toBe("translated:title");
    expect(xlargePageTitle(root, { record: {} }, translate)).toBe("translated:title");
  });

  test("translates pageTitle when there is no title", () => {
    expect(xlargePageTitle({ pageTitle: "page" }, {}, translate)).toBe("translated:page");
  });

  test("prefers title over pageTitle", () => {
    expect(xlargePageTitle({ title: "title", pageTitle: "page" }, {}, translate)).toBe("translated:title");
  });

  test("returns an empty string when neither title nor pageTitle is present", () => {
    expect(xlargePageTitle({}, {}, translate)).toBe("");
  });

  test("returns an empty string for a non-string pageTitle", () => {
    expect(xlargePageTitle({ pageTitle: 42 }, {}, translate)).toBe("");
  });

  test("names the captured crm.deals root as xlarge's web client does", () => {
    const root = fixture.messages
      .flatMap((message) => message.updateComponents?.components ?? [])
      .find((component) => component.id === "root");
    const words: Record<string, string> = { "crm.title.deals": "Deals" };

    expect(root).toBeDefined();
    expect(xlargePageTitle(root!, {}, (code) => words[code] ?? code)).toBe("Deals");
  });
});
